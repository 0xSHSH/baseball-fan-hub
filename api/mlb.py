"""Reduce MLB responses to display fields. All times from MLB remain UTC."""

import datetime as dt
import json, sqlite3, os, time, threading, re
from pathlib import Path
from contextlib import closing
import httpx

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = (
    json.loads((ROOT / "api/sample.json").read_text())
    if (ROOT / "api/sample.json").exists()
    else {}
)
DB = os.getenv("DIAMOND_DB", "pulse.sqlite")
locks = [threading.Lock() for _ in range(32)]


def schedule(raw):
    games = []
    for day in raw["dates"]:
        for g in day["games"]:
            lines = g.get("linescore", {})

            def club(side):
                t = g["teams"][side]
                team = t["team"]
                return dict(
                    id=team["id"],
                    name=team["name"],
                    abbr=team.get("abbreviation", team["name"][:3]),
                    score=t.get("score"),
                    hits=lines.get("teams", {}).get(side, {}).get("hits"),
                    errors=lines.get("teams", {}).get(side, {}).get("errors"),
                    innings=[
                        i.get(side, {}).get("runs") for i in lines.get("innings", [])
                    ],
                )

            games.append(
                dict(
                    id=g["gamePk"],
                    time=g["gameDate"],
                    venue=g["venue"]["name"],
                    state=g["status"]["abstractGameState"],
                    detail=g["status"]["detailedState"],
                    inning=lines.get("currentInningOrdinal", ""),
                    half=lines.get("inningHalf", ""),
                    away=club("away"),
                    home=club("home"),
                    weather=g.get("weather", {}),
                )
            )
    return games


def teams(raw):
    result = []
    for t in raw["teams"]:
        venue = t.get("venue", {})
        loc = venue.get("location", {})
        result.append(
            dict(
                id=t["id"],
                name=t["name"],
                abbr=t["abbreviation"],
                venue=venue.get("name", ""),
                city=loc.get("city", ""),
                state=loc.get("stateAbbrev", ""),
            )
        )
    return sorted(result, key=lambda x: x["name"])


def standings(raw):
    return [
        dict(
            id=t["team"]["id"],
            name=t["team"]["name"],
            wins=t["wins"],
            losses=t["losses"],
            pct=t["winningPercentage"],
            diff=t.get("runDifferential", 0),
            division=r["division"]["id"],
            rank=t.get("divisionRank", "–"),
        )
        for r in raw["records"]
        for t in r["teamRecords"]
    ]


def players(raw):
    return [
        dict(
            id=p["player"]["id"],
            name=p["player"]["fullName"],
            team=p.get("team", {}).get("name", "Multiple clubs"),
            position=p.get("position", {}).get("abbreviation", "–"),
            **{
                k: p["stat"].get(k)
                for k in ["avg", "homeRuns", "rbi", "ops", "hits", "gamesPlayed"]
            },
        )
        for group in raw["stats"]
        for p in group["splits"]
        if p.get("player")
    ]


def clips(raw):
    items = raw.get("highlights", {}).get("highlights", {}).get("items", [])
    story = raw.get("editorial", {}).get("recap", {}).get("mlb", {})
    stories = []
    if re.fullmatch("[a-zA-Z0-9_-]+", story.get("slug") or ""):
        stories.append(
            dict(
                title=story.get("headline"),
                url="https://www.mlb.com/news/" + story["slug"],
                duration="Read",
            )
        )
    return (
        stories
        + [
            dict(
                title=x.get("title") or x.get("headline"),
                url="https://www.mlb.com/video/" + x["slug"],
                duration=x.get("duration"),
            )
            for x in items
            if re.fullmatch("[a-zA-Z0-9_-]+", x.get("slug") or "")
        ][:12]
    )


def history(raw):
    return [
        [
            day["date"],
            g["gamePk"],
            g["teams"]["home"]["team"]["id"],
            g["teams"]["away"]["team"]["id"],
            g["teams"]["home"]["score"],
            g["teams"]["away"]["score"],
        ]
        for day in raw["dates"]
        for g in day["games"]
        if g["status"]["abstractGameState"] == "Final"
        and all("score" in t for t in g["teams"].values())
    ]


def cached(key, endpoint, transform, ttl):
    with locks[hash(key) % len(locks)], closing(sqlite3.connect(DB, timeout=10)) as db:
        db.execute(
            "create table if not exists responses(k text primary key,at integer,payload text)"
        )
        old = db.execute(
            "select at,payload from responses where k=?", (key,)
        ).fetchone()
        now = int(time.time())
        if old and now - old[0] < ttl:
            return dict(data=json.loads(old[1]), source="Cached MLB", at=old[0])
        if os.getenv("OFFLINE") != "1":
            try:
                res = httpx.get(
                    "https://statsapi.mlb.com/api/v1/" + endpoint, timeout=8
                )
                res.raise_for_status()
                value = transform(res.json())
                with db:
                    db.execute(
                        "insert or replace into responses values(?,?,?)",
                        (key, now, json.dumps(value)),
                    )
                    db.execute(
                        "delete from responses where k in (select k from responses order by at desc limit -1 offset 350)"
                    )
                return dict(data=value, source="MLB Stats API", at=now)
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                pass
        if old:
            return dict(data=json.loads(old[1]), source="Stale cache", at=old[0])
        if key in SAMPLE:
            return dict(data=SAMPLE[key], source="Archive snapshot", at=None)
        raise ConnectionError("MLB unavailable. Try the archived July 4, 2025 slate.")


def contacts(raw):
    hits = []
    for p in raw.get("allPlays", []):
        for event in p.get("playEvents", []):
            hit = event.get("hitData", {})
            coords = hit.get("coordinates", {})
            if not all(
                isinstance(coords.get(key), (float, int))
                for key in ["coordX", "coordY"]
            ):
                continue
            hits.append(
                dict(
                    x=coords["coordX"],
                    y=coords["coordY"],
                    speed=hit.get("launchSpeed"),
                    angle=hit.get("launchAngle"),
                    distance=hit.get("totalDistance"),
                    inning=p["about"]["inning"],
                    half=p["about"]["halfInning"],
                    batter=p["matchup"]["batter"]["fullName"],
                    result=p["result"].get("event", "Contact"),
                )
            )
    return hits
