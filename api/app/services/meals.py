"""Meal chat: one Claude call per message that replies, logs food as a meal,
and updates the daily targets when the user asks for that."""

import json
import time
from collections import Counter
from datetime import UTC, date, datetime, timedelta
from typing import Any, Literal

import anthropic
from anthropic.types import MessageParam, OutputConfigParam
from pydantic import BaseModel, Field, ValidationError
from supabase import AsyncClient

from app.config import settings
from app.db import rows
from app.prompts import render_prompt

MealType = Literal["breakfast", "lunch", "dinner", "snack"]

# Structured outputs reject numeric bounds like "minimum"; the Pydantic models
# below enforce the ranges instead.
_NUTRIENT = {"type": "number"}
_GRAMS = {"type": "integer"}

# Written out by hand (rather than generated from the models below) because
# structured outputs require additionalProperties: false on every object.
REPLY_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "reply": {"type": "string"},
        "meal_type": {
            "anyOf": [
                {"type": "string", "enum": ["breakfast", "lunch", "dinner", "snack"]},
                {"type": "null"},
            ]
        },
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "quantity": {"type": "string"},
                    "calories": _NUTRIENT,
                    "protein_g": _NUTRIENT,
                    "carbs_g": _NUTRIENT,
                    "fat_g": _NUTRIENT,
                },
                "required": [
                    "name",
                    "quantity",
                    "calories",
                    "protein_g",
                    "carbs_g",
                    "fat_g",
                ],
                "additionalProperties": False,
            },
        },
        "targets": {
            "anyOf": [
                {
                    "type": "object",
                    "properties": {
                        "calories": _GRAMS,
                        "protein_g": _GRAMS,
                        "carbs_g": _GRAMS,
                        "fat_g": _GRAMS,
                    },
                    "required": ["calories", "protein_g", "carbs_g", "fat_g"],
                    "additionalProperties": False,
                },
                {"type": "null"},
            ]
        },
    },
    "required": ["reply", "meal_type", "items", "targets"],
    "additionalProperties": False,
}


class FoodItem(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    quantity: str = Field(max_length=200)
    calories: float = Field(ge=0)
    protein_g: float = Field(ge=0)
    carbs_g: float = Field(ge=0)
    fat_g: float = Field(ge=0)


class Targets(BaseModel):
    """Same ranges as the CHECK constraints on the targets table."""

    calories: int = Field(ge=500, le=10000)
    protein_g: int = Field(ge=0, le=1000)
    carbs_g: int = Field(ge=0, le=1000)
    fat_g: int = Field(ge=0, le=1000)


class MealReply(BaseModel):
    reply: str
    meal_type: MealType | None
    items: list[FoodItem]
    # Set only when the user asked to set or change their daily targets.
    targets: Targets | None = None


class InvalidReplyError(Exception):
    """Claude's reply did not match the schema, e.g. it was cut off."""


_TOTAL_FIELDS = ("calories", "protein_g", "carbs_g", "fat_g")


HISTORY_DAYS = 30


async def _today(supabase: AsyncClient, eaten_on: date) -> dict[str, Any]:
    """Targets, today's totals and meals, and the past 30 days, as context for
    the prompt. RLS limits every query to the caller's own rows."""
    start = (eaten_on - timedelta(days=HISTORY_DAYS)).isoformat()
    day_iso = eaten_on.isoformat()
    targets = rows(await supabase.table("targets").select("*").execute())[0]
    totals = rows(
        await supabase.table("daily_totals")
        .select("*")
        .eq("eaten_on", day_iso)
        .execute()
    )
    meals = rows(
        await supabase.table("meals")
        .select("meal_type, description")
        .eq("eaten_on", day_iso)
        .order("created_at")
        .execute()
    )
    past = rows(
        await supabase.table("daily_totals")
        .select("*")
        .gte("eaten_on", start)
        .lt("eaten_on", day_iso)
        .order("eaten_on")
        .execute()
    )
    foods = rows(
        await supabase.table("meal_items")
        .select("name, meals!inner(eaten_on)")
        .gte("meals.eaten_on", start)
        .lte("meals.eaten_on", day_iso)
        .execute()
    )
    day = totals[0] if totals else dict.fromkeys(_TOTAL_FIELDS, 0)
    history = [
        {"date": d["eaten_on"], **{f: round(float(d[f])) for f in _TOTAL_FIELDS}}
        for d in past
    ]
    average = (
        {f: round(sum(h[f] for h in history) / len(history)) for f in _TOTAL_FIELDS}
        if history
        else None
    )
    frequent = Counter(f["name"].strip().lower() for f in foods).most_common(10)
    return {
        "targets": targets,
        "totals": {f: round(float(day[f])) for f in _TOTAL_FIELDS},
        "meals": meals,
        "history": history,
        "average": average,
        "frequent": frequent,
    }


async def handle_message(
    supabase: AsyncClient,
    client: anthropic.AsyncAnthropic,
    message: str,
    eaten_on: date,
    local_time: str,
) -> dict[str, Any]:
    """Ask Claude about `message`; if it describes food, save it as a meal.

    Returns the reply, the saved meal and new targets (each None when nothing
    changed), token usage and duration.
    Raises InvalidReplyError when the reply does not match the schema.
    """
    # Creates the caller's users row and default targets on their first message.
    user_id = (await supabase.rpc("ensure_app_user").execute()).data
    system = render_prompt(
        "meal_system",
        eaten_on=eaten_on.isoformat(),
        local_time=local_time,
        **await _today(supabase, eaten_on),
    )
    output_config: OutputConfigParam = {
        "format": {"type": "json_schema", "schema": REPLY_SCHEMA}
    }
    messages: list[MessageParam] = [{"role": "user", "content": message}]
    started = time.perf_counter()
    response = await client.messages.create(
        model=settings.llm_model,
        max_tokens=settings.max_tokens,
        system=system,
        messages=messages,
        output_config=output_config,
    )
    duration_ms = round((time.perf_counter() - started) * 1000)

    text = "".join(block.text for block in response.content if block.type == "text")
    try:
        parsed = MealReply.model_validate(json.loads(text))
    except (json.JSONDecodeError, ValidationError) as exc:
        raise InvalidReplyError(
            f"Claude's reply could not be read (stop reason: {response.stop_reason})."
        ) from exc

    usage = {
        "input_tokens": response.usage.input_tokens,
        "output_tokens": response.usage.output_tokens,
    }
    meal = None
    if parsed.items:
        meal_type = parsed.meal_type or "snack"
        items = [item.model_dump() for item in parsed.items]
        result = await supabase.rpc(
            "log_meal",
            {
                "p_eaten_on": eaten_on.isoformat(),
                "p_meal_type": meal_type,
                "p_description": message,
                "p_reply": parsed.reply,
                "p_items": items,
                "p_ai_estimate": parsed.model_dump(),
                "p_model": settings.llm_model,
                "p_input_tokens": usage["input_tokens"],
                "p_output_tokens": usage["output_tokens"],
                "p_duration_ms": duration_ms,
            },
        ).execute()
        meal = {"id": result.data, "meal_type": meal_type, "items": items}

    targets = None
    if parsed.targets:
        targets = parsed.targets.model_dump()
        await (
            supabase.table("targets")
            .update({**targets, "updated_at": datetime.now(UTC).isoformat()})
            .eq("user_id", user_id)
            .execute()
        )

    return {
        "reply": parsed.reply,
        "meal": meal,
        "targets": targets,
        "duration_ms": duration_ms,
        **usage,
    }
