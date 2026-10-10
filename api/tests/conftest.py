"""Shared fixtures.

Claude and Supabase are replaced at their dependency boundaries by small fakes,
so the tests need no keys, no network, and cost nothing. Overriding
get_supabase also skips Clerk token checking; `anonymous` keeps it.
"""

from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient

from app.clients.anthropic import get_anthropic_client
from app.deps import get_supabase
from app.main import app
from tests.fakes import FakeAnthropic, FakeSupabase


@pytest.fixture
def claude() -> FakeAnthropic:
    return FakeAnthropic()


@pytest.fixture
def db() -> FakeSupabase:
    return FakeSupabase()


@pytest.fixture
async def client(claude: FakeAnthropic, db: FakeSupabase) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_anthropic_client] = lambda: claude
    app.dependency_overrides[get_supabase] = lambda: db
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
async def anonymous() -> AsyncIterator[AsyncClient]:
    """A client with no dependency overrides: real Clerk token checking."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as c:
        yield c
