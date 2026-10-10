import json

import httpx2
from anthropic import APIStatusError
from httpx import AsyncClient

from tests.fakes import FakeAnthropic, FakeSupabase

BODY = {"message": "2 eggs and toast", "eaten_on": "2026-10-09", "local_time": "08:30"}

EGGS = {
    "reply": "Logged breakfast: about 300 kcal.",
    "meal_type": "breakfast",
    "items": [
        {
            "name": "eggs",
            "quantity": "2 large",
            "calories": 140,
            "protein_g": 12,
            "carbs_g": 1,
            "fat_g": 10,
        },
        {
            "name": "toast",
            "quantity": "1 slice",
            "calories": 160,
            "protein_g": 5,
            "carbs_g": 28,
            "fat_g": 3,
        },
    ],
    "targets": None,
}

NEW_TARGETS = {"calories": 1800, "protein_g": 100, "carbs_g": 225, "fat_g": 55}


async def test_food_is_logged_as_a_meal(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    claude.text = json.dumps(EGGS)

    res = await client.post("/api/py/messages", json=BODY)

    assert res.status_code == 200
    body = res.json()
    assert body["reply"] == EGGS["reply"]
    assert body["meal"]["meal_type"] == "breakfast"
    assert len(body["meal"]["items"]) == 2
    [params] = db.logged_meals()
    assert db.rpc_calls[0][0] == "ensure_app_user"
    assert params["p_description"] == "2 eggs and toast"
    assert params["p_eaten_on"] == "2026-10-09"
    assert params["p_ai_estimate"] == EGGS


async def test_prompt_includes_targets_and_time(
    client: AsyncClient, claude: FakeAnthropic
) -> None:
    await client.post("/api/py/messages", json=BODY)

    [call] = claude.calls
    assert "2000 kcal" in call["system"]
    assert "08:30" in call["system"]
    assert call["output_config"]["format"]["type"] == "json_schema"


async def test_non_food_logs_nothing(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    res = await client.post(
        "/api/py/messages", json={**BODY, "message": "what should I eat?"}
    )

    assert res.status_code == 200
    assert res.json()["meal"] is None
    assert db.logged_meals() == []


async def test_missing_meal_type_defaults_to_snack(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    claude.text = json.dumps({**EGGS, "meal_type": None})

    res = await client.post("/api/py/messages", json=BODY)

    assert res.json()["meal"]["meal_type"] == "snack"


async def test_unreadable_reply_is_502(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    claude.text = '{"reply": "cut off'

    res = await client.post("/api/py/messages", json=BODY)

    assert res.status_code == 502
    assert db.logged_meals() == []


async def test_provider_error_is_502(
    client: AsyncClient, claude: FakeAnthropic
) -> None:
    request = httpx2.Request("POST", "https://gateway.test/v1/messages")
    claude.error = APIStatusError(
        "model not allowed",
        response=httpx2.Response(401, request=request),
        body=None,
    )

    res = await client.post("/api/py/messages", json=BODY)

    assert res.status_code == 502
    assert "model not allowed" in res.json()["detail"]


async def test_input_is_validated(client: AsyncClient, claude: FakeAnthropic) -> None:
    too_long = {**BODY, "message": "x" * 1001}
    for bad in (
        {**BODY, "message": "   "},
        too_long,
        {**BODY, "local_time": "8:30pm"},
    ):
        res = await client.post("/api/py/messages", json=bad)
        assert res.status_code == 422
    assert claude.calls == []


async def test_requested_targets_are_saved(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    claude.text = json.dumps(
        {"reply": "Set.", "meal_type": None, "items": [], "targets": NEW_TARGETS}
    )

    res = await client.post(
        "/api/py/messages", json={**BODY, "message": "set my targets for 55 kg"}
    )

    assert res.status_code == 200
    assert res.json()["targets"] == NEW_TARGETS
    [update] = db.updates["targets"]
    assert {k: update[k] for k in NEW_TARGETS} == NEW_TARGETS
    assert db.logged_meals() == []


async def test_targets_untouched_without_a_request(
    client: AsyncClient, db: FakeSupabase
) -> None:
    res = await client.post("/api/py/messages", json=BODY)

    assert res.json()["targets"] is None
    assert db.updates.get("targets", []) == []


async def test_out_of_range_targets_are_rejected(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    claude.text = json.dumps(
        {
            "reply": "Set.",
            "meal_type": None,
            "items": [],
            "targets": {**NEW_TARGETS, "calories": 100},
        }
    )

    res = await client.post("/api/py/messages", json=BODY)

    assert res.status_code == 502
    assert db.updates.get("targets", []) == []


async def test_prompt_includes_history_and_frequent_foods(
    client: AsyncClient, claude: FakeAnthropic, db: FakeSupabase
) -> None:
    # The fake returns the same rows for every daily_totals query, so "today"
    # and the history both see these two days.
    db.tables["daily_totals"] = [
        {
            "eaten_on": "2026-10-07",
            "calories": 1800,
            "protein_g": 80,
            "carbs_g": 200,
            "fat_g": 60,
        },
        {
            "eaten_on": "2026-10-08",
            "calories": 2200,
            "protein_g": 100,
            "carbs_g": 250,
            "fat_g": 70,
        },
    ]
    db.tables["meal_items"] = [
        {"name": "Greek yogurt"},
        {"name": "greek yogurt "},
        {"name": "Rice"},
    ]

    await client.post(
        "/api/py/messages", json={**BODY, "message": "how did I do this month?"}
    )

    system = claude.calls[0]["system"]
    assert "2026-10-07: 1800, 80, 200, 60" in system
    assert "Average per logged day: 2000 kcal, 90 g" in system
    assert "greek yogurt (2), rice (1)" in system


async def test_prompt_says_when_there_is_no_history(
    client: AsyncClient, claude: FakeAnthropic
) -> None:
    await client.post("/api/py/messages", json=BODY)

    assert "No meals logged in the 30 days before today." in claude.calls[0]["system"]
