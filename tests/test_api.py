from fastapi.testclient import TestClient
from api.app import app
from api import mlb
from api.model import forecast
import pytest


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setenv("OFFLINE", "1")
    monkeypatch.setattr(mlb, "DB", str(tmp_path / "cache.sqlite"))


client = TestClient(app)


def test_scores():
    data = client.get("/api/games?day=2025-07-04").json()
    assert data["source"] == "Archive snapshot"
    assert len(data["data"]) == 15
    for game in data["data"]:
        for t in ("home", "away"):
            assert sum(n or 0 for n in game[t]["innings"]) == game[t]["score"]
    assert data["data"][0]["away"]["score"] == 11


def test_season():
    for k, n in [("teams", 30), ("players", 100), ("standings", 30)]:
        assert len(client.get(f"/api/season/{k}?year=2025").json()["data"]) == n


def test_no_invention():
    assert client.get("/api/games?day=2025-01-01").status_code == 503
    assert client.get("/api/games?day=oops").status_code == 422
    assert client.get("/api/season/unknown?year=2025").status_code == 404
    assert any(
        x["url"].startswith("https://www.mlb.com/video/")
        for x in client.get("/api/highlights/777245").json()["data"]
    )
    assert client.get("/api/contact/777245").json()["data"][0]["speed"] == 98.5


def test_no_future_games():
    h = mlb.SAMPLE["history2025"]
    result = forecast(h, "2025-07-04", 120, 111)
    assert result == forecast(
        [g for g in h if g[0] < "2025-07-04"], "2025-07-04", 120, 111
    )
    assert 0 < result["probability"] < 1 and result["test"] > 100
    assert forecast(h, "2025-01-01", 120, 111) is None


def test_cache(monkeypatch):
    monkeypatch.setenv("OFFLINE", "0")

    class Reply:
        def raise_for_status(self):
            pass

        def json(self):
            return {"dates": []}

    monkeypatch.setattr(mlb.httpx, "get", lambda *a, **kw: Reply())
    assert mlb.cached("x", "demo", mlb.schedule, 600)["data"] == []
    assert mlb.cached("x", "demo", mlb.schedule, 600)["source"] == "Cached MLB"
    monkeypatch.setenv("OFFLINE", "1")
    assert mlb.cached("x", "demo", mlb.schedule, 0)["source"] == "Stale cache"
