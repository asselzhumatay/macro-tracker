"""Shared helpers: call the app's real meal-chat code with a fake database.

Uses the same prompt, JSON schema and model as the live app (settings from
api/.env), but replaces Supabase with tests.fakes.FakeSupabase, so nothing is
read from or written to the real database. Each run calls the model and costs
a little of the gateway budget.
"""

import json
from datetime import date
from pathlib import Path
from typing import Any

from app.clients.anthropic import get_anthropic_client
from app.config import settings
from app.services.meals import handle_message
from tests.fakes import FakeSupabase

RESULTS = Path(__file__).parent / "results"
DAY = date(2026, 10, 10)


async def kcal_for(message: str, db: FakeSupabase | None = None) -> dict[str, Any]:
    """Send one chat message; return total kcal of the logged items and timing."""
    result = await handle_message(
        db or FakeSupabase(), get_anthropic_client(), message, DAY, "12:30"
    )
    items = (result["meal"] or {}).get("items", [])
    return {
        "kcal": round(sum(i["calories"] for i in items)),
        "seconds": round(result["duration_ms"] / 1000, 1),
        "tokens": result["input_tokens"] + result["output_tokens"],
        "reply": result["reply"],
    }


def save(name: str, payload: dict[str, Any]) -> Path:
    """Write results/latest-<name>.json (the dated originals are kept)."""
    path = RESULTS / f"latest-{name}.json"
    path.write_text(json.dumps({"model": settings.llm_model, **payload}, indent=2))
    return path
