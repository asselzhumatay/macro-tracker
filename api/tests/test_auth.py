from httpx import AsyncClient

BODY = {"message": "2 eggs", "eaten_on": "2026-10-09", "local_time": "08:30"}


async def test_messages_require_a_token(anonymous: AsyncClient) -> None:
    res = await anonymous.post("/api/py/messages", json=BODY)

    assert res.status_code == 401


async def test_a_malformed_token_is_rejected(anonymous: AsyncClient) -> None:
    res = await anonymous.post(
        "/api/py/messages",
        json=BODY,
        headers={"Authorization": "Bearer not-a-jwt"},
    )

    assert res.status_code == 401


async def test_health_needs_no_token(anonymous: AsyncClient) -> None:
    res = await anonymous.get("/api/py/health")

    assert res.status_code == 200
