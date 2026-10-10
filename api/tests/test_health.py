from httpx import AsyncClient


async def test_health(client: AsyncClient) -> None:
    response = await client.get("/api/py/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
