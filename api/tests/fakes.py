"""Stand-ins for the Anthropic and Supabase clients."""

from types import SimpleNamespace
from typing import Any

TARGETS = {"calories": 2000, "protein_g": 120, "carbs_g": 225, "fat_g": 65}


class _Messages:
    def __init__(self, fake: "FakeAnthropic") -> None:
        self._fake = fake

    async def create(self, **kwargs: Any) -> Any:
        self._fake.calls.append(kwargs)
        if self._fake.error is not None:
            raise self._fake.error
        return SimpleNamespace(
            content=[SimpleNamespace(type="text", text=self._fake.text)],
            stop_reason="end_turn",
            usage=SimpleNamespace(input_tokens=5, output_tokens=7),
        )


class FakeAnthropic:
    """Records each request and returns `text` as the reply (or raises `error`)."""

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []
        self.text = '{"reply": "Hi!", "meal_type": null, "items": [], "targets": null}'
        self.error: Exception | None = None
        self.messages = _Messages(self)


class _Query:
    """A chainable query; every filter is a no-op and execute() returns `data`."""

    def __init__(self, data: Any, updates: list[dict[str, Any]] | None = None) -> None:
        self._data = data
        self.updates = updates if updates is not None else []

    def select(self, *args: Any) -> "_Query":
        return self

    def eq(self, *args: Any) -> "_Query":
        return self

    def order(self, *args: Any) -> "_Query":
        return self

    def gte(self, *args: Any) -> "_Query":
        return self

    def lt(self, *args: Any) -> "_Query":
        return self

    def lte(self, *args: Any) -> "_Query":
        return self

    def update(self, values: dict[str, Any]) -> "_Query":
        self.updates.append(values)
        return self

    async def execute(self) -> SimpleNamespace:
        return SimpleNamespace(data=self._data)


class FakeSupabase:
    """Serves fixed table contents and records rpc() and update() calls."""

    def __init__(self) -> None:
        self.tables: dict[str, Any] = {
            "targets": [TARGETS],
            "daily_totals": [],
            "meals": [],
            "meal_items": [],
        }
        self.rpc_calls: list[tuple[str, dict[str, Any]]] = []
        self.updates: dict[str, list[dict[str, Any]]] = {}

    def table(self, name: str) -> _Query:
        return _Query(self.tables[name], self.updates.setdefault(name, []))

    def rpc(self, name: str, params: dict[str, Any] | None = None) -> _Query:
        self.rpc_calls.append((name, params or {}))
        return _Query("00000000-0000-0000-0000-000000000001")

    def logged_meals(self) -> list[dict[str, Any]]:
        """Parameters of each log_meal() call."""
        return [params for name, params in self.rpc_calls if name == "log_meal"]
