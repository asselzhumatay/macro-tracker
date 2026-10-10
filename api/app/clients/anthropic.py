import anthropic

from app.config import settings

# The SDK default is 2; more retries ride out bursts of rate limiting.
_MAX_RETRIES = 4
_TIMEOUT_S = 120.0


def get_anthropic_client() -> anthropic.AsyncAnthropic:
    """The Anthropic client used by request handlers (a FastAPI dependency).

    With the Stanford gateway the key goes in `Authorization: Bearer`
    (auth_token); a direct Anthropic key goes in `x-api-key` (api_key).
    """
    return anthropic.AsyncAnthropic(
        api_key=settings.anthropic_api_key or None,
        auth_token=settings.anthropic_auth_token or None,
        base_url=settings.anthropic_base_url or None,
        max_retries=_MAX_RETRIES,
        timeout=_TIMEOUT_S,
    )
