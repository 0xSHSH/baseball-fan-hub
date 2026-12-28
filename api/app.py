from datetime import date, datetime
from zoneinfo import ZoneInfo
from functools import lru_cache
import json, os, httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from . import mlb
from .model import forecast

app = FastAPI(title="DiamondPulse", version="1.0")


@app.exception_handler(ConnectionError)
async def unavailable(request, exc):
    return JSONResponse({"detail": str(exc)}, 503)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/api/games")
def games(day: date):
    if not 2000 <= day.year <= datetime.now().year + 1:
        raise HTTPException(422, "Unsupported date")
    today = datetime.now(ZoneInfo("America/New_York")).date()
    return mlb.cached(
        str(day),
        f"schedule?sportId=1&date={day}&hydrate=linescore,team,weather",
        mlb.schedule,
        30 if day == today else 3600,
    )


@app.get("/api/season/{kind}")
def season(kind: str, year: int = Query(ge=2000, le=datetime.now().year)):
    sources = {
        "teams": (f"teams?sportId=1&season={year}&hydrate=venue(location)", mlb.teams),
        "standings": (f"standings?leagueId=103,104&season={year}", mlb.standings),
        "players": (
            f"stats?stats=season&group=hitting&season={year}&sportIds=1&limit=100&sortStat=homeRuns",
            mlb.players,
        ),
        "history": (f"schedule?sportId=1&season={year}&gameType=R", mlb.history),
    }
    if kind not in sources:
        raise HTTPException(404)
    return mlb.cached(kind + str(year), *sources[kind], 1800)


@app.get("/api/highlights/{game}")
def highlights(game: int):
    if not 1 <= game < 10000000:
        raise HTTPException(422)
    return mlb.cached("clips" + str(game), f"game/{game}/content", mlb.clips, 900)


@app.get("/api/forecast")
def prediction(day: date, home: int, away: int):
    if home == away or not 2000 <= day.year <= datetime.now().year:
        raise HTTPException(422)
    result = season("history", day.year)
    return {**result, "data": forecast(result["data"], str(day), home, away)}


@app.get("/api/features")
def features():
    return {"ai": os.getenv("DIAMOND_OLLAMA") == "1"}


@app.post("/api/summary")
def ai_summary(day: date, game: int):
    if os.getenv("DIAMOND_OLLAMA") != "1":
        raise HTTPException(404)
    record = next((x for x in games(day)["data"] if x["id"] == game), None)
    if not record or record["state"] != "Final":
        raise HTTPException(422, "Only final games are supported")
    try:
        response = httpx.post(
            "http://127.0.0.1:11434/api/generate",
            timeout=90,
            json={
                "model": os.getenv("DIAMOND_MODEL", "llama3.2"),
                "stream": False,
                "prompt": "Write two short baseball recap sentences using only this game JSON. Mention the final score. No invented players. "
                + json.dumps(record),
                "options": {"num_predict": 150, "temperature": 0},
            },
        )
        response.raise_for_status()
        return {"summary": response.json()["response"]}
    except (ValueError, KeyError, httpx.HTTPError):
        raise HTTPException(503, "Local model unavailable")


@app.get("/api/contact/{game}")
def contact(game: int):
    if not 1 <= game < 10000000:
        raise HTTPException(422)
    return mlb.cached(
        "contact" + str(game), f"game/{game}/playByPlay", mlb.contacts, 90
    )


if (mlb.ROOT / "web/dist").exists():
    app.mount("/", StaticFiles(directory=mlb.ROOT / "web/dist", html=True))
