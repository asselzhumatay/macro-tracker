import re
from datetime import date
from typing import Annotated, Any

import anthropic
from fastapi import APIRouter, Depends, HTTPException
from pydantic import AfterValidator, BaseModel, StringConstraints
from supabase import AsyncClient

from app.clients.anthropic import get_anthropic_client
from app.deps import get_supabase
from app.services import meals

router = APIRouter()


def _clock(value: str) -> str:
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", value):
        raise ValueError("local_time must be HH:MM")
    return value


class MessageIn(BaseModel):
    # Capped so one request can't run up a large bill on the shared key.
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ]
    eaten_on: date
    local_time: Annotated[str, AfterValidator(_clock)]


class MessageOut(BaseModel):
    reply: str
    meal: dict[str, Any] | None
    targets: dict[str, int] | None
    input_tokens: int
    output_tokens: int
    duration_ms: int


@router.post("/messages")
async def send_message(
    body: MessageIn,
    supabase: AsyncClient = Depends(get_supabase),
    client: anthropic.AsyncAnthropic = Depends(get_anthropic_client),
) -> MessageOut:
    """Reply to a chat message, logging a meal when it describes food and
    saving new daily targets when the user asks to change them.

    An unreadable reply is a 502; an error from the model provider is a 502
    with its message.
    """
    try:
        result = await meals.handle_message(
            supabase, client, body.message, body.eaten_on, body.local_time
        )
    except meals.InvalidReplyError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except anthropic.APIStatusError as exc:
        raise HTTPException(
            status_code=502, detail=f"The AI service returned an error: {exc.message}"
        ) from exc
    except anthropic.APIConnectionError as exc:
        raise HTTPException(
            status_code=502, detail="Could not reach the AI service."
        ) from exc
    return MessageOut.model_validate(result)
