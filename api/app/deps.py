"""Request-scoped dependencies."""

from supabase import AsyncClient, acreate_client

from app.config import settings


async def get_supabase() -> AsyncClient:
    """A Supabase client with the secret key (version 1: no sign-in, shared data)."""
    return await acreate_client(settings.supabase_url, settings.supabase_secret_key)
