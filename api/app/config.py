"""Runtime settings, read from the environment and a local `.env`."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    supabase_url: str = ""
    # Server-only key that bypasses RLS. Version 1 has no sign-in, so the API
    # (never the browser) reads and writes the shared tables with it.
    supabase_secret_key: str = ""

    # Stanford AI API Gateway: root URL (no /v1) and the key sent as a Bearer
    # token. Leave both empty and set ANTHROPIC_API_KEY to call Anthropic
    # directly. Named AI_GATEWAY_* rather than ANTHROPIC_* because Claude Code
    # and other tools export ANTHROPIC_BASE_URL, which would override .env.
    ai_gateway_url: str = ""
    ai_gateway_key: str = ""
    anthropic_api_key: str = ""
    # Model id or gateway alias; must match an alias the key is allowed to use.
    llm_model: str = "claude-opus-5-5"

    max_tokens: int = 4096


settings = Settings()
