![DiamondPulse — Follow every inning. Explore every hit.](web/public/banner.svg)

# DiamondPulse

**A baseball dashboard by Shanmukh Sharma** · [Download the preview](https://github.com/0xSHSH/baseball-fan-hub/releases/tag/v1.0.0-preview.1) · [Run locally](#run-locally) · [Data and predictions](#data-and-predictions)

Follow a game inning by inning, compare hitters and explore where the ball landed. No account or cloud AI key required.

![Game day in dark mode showing Boston at Washington](screens/desktop.png)

## Start with a game

Open **Game day → Explore July 4, 2025** or **Open archive** and choose Boston at Washington. Look at the fifth inning. Boston scored seven runs on the way to an 11–2 win. Scroll to **Contact map**, filter to away batters, then step through the plays. Each point opens a description and the available exit speed, launch angle and distance.

![Interactive field plotting batted balls](screens/field-desktop.png)

| Explore | What to try |
| --- | --- |
| Game day | Change dates, hide spoilers, check inning totals or follow a highlight link. Today's schedule refreshes every 45 seconds. |
| Players | Compare two hitters from the season's top 100 by home runs, save favorites and build a nine-hitter lineup. |
| Standings and ballparks | Browse clubs, inspect a venue and plan what to wear using game weather or your own temperature. |
| Fan zone | Make picks before first pitch, settle completed games, answer the daily quiz and review XP, badges and streaks. |
| Video lab | Open a local video and jump between likely scene changes. Frame differences can flag camera cuts or flashes. They cannot classify home runs. |

<p align="center"><img src="screens/players-desktop.png" width="74%" alt="Player comparison in light mode"> <img src="screens/mobile.png" width="23%" alt="Phone scoreboard"></p>

## Run locally

Install Git and Docker with Compose v2.24 or newer. From a downloaded ZIP, extract it and skip the first two commands.

~~~sh
git clone https://github.com/0xSHSH/baseball-fan-hub.git
cd baseball-fan-hub
docker compose up -d --build --wait
~~~

Open [the dashboard](http://localhost:8000) or [interactive API docs](http://localhost:8000/docs). Stop with `docker compose down`. The SQLite cache persists in a Docker volume.

For a repeatable demo, run `OFFLINE=1 docker compose up -d --build --wait` in a POSIX shell. The first build still downloads dependencies. The bundled snapshot covers 15 games, 30 clubs, season batting leaders and standings. Detailed contact and highlight data are bundled for Boston at Washington only. External video links require internet access.

### Develop without Docker

Use Python 3.12 and Node.js 22. Run from the repository root.

~~~sh
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt pytest playwright
(cd web && npm ci && npm run build)
python -m pytest -q
python -m uvicorn api.app:app --port 8000
~~~

On Windows PowerShell activate with `.venv\Scripts\Activate.ps1` and run the npm commands inside the web directory. Rebuild after frontend edits. The original Streamlit prototype remains in main.py for reference and uses simulated data. Docker starts the React and FastAPI application.

## Data and predictions

- **Sources.** FastAPI requests the [MLB Stats API](https://statsapi.mlb.com/) and caches results in SQLite. Check the source label before treating a score as current. Offseason dates may have no games. [MLB data notice](http://gdx.mlb.com/components/copyright.txt). Independent project with no MLB affiliation.
- **Pregame model.** Logistic regression uses season results available before the selected date, including winning percentage and run differential. The last fifth of eligible examples is held out chronologically. Accuracy counts correct winners. The Brier score measures squared probability error, where lower is better. Limited history can leave the forecast unavailable. Season leaderboards are season totals, not historical forecasts.
- **Assistant.** Ask about runs, hits, weather or the venue using built-in rules. For optional generated recaps, run Ollama locally with llama3.2 installed and start the native server with `DIAMOND_OLLAMA=1 python -m uvicorn api.app:app`. Override the model with DIAMOND_MODEL. The server expects Ollama on loopback port 11434. Check generated text against the box score.
- **Privacy.** Video analysis stays in the browser. Picks, watchlists and fan progress are local to the browser profile. Clearing site data removes them. The prediction league is a personal scorecard with no shared rankings.

## Verify a change

Start the native server with OFFLINE=1. In another activated terminal run `playwright install chromium` and `python tests/browser.py`. The browser suite exercises desktop and mobile layouts and writes PNGs to screens/. [GitHub Actions](https://github.com/0xSHSH/baseball-fan-hub/actions) also builds the frontend, runs API tests and checks Docker health.

If startup fails, inspect `docker compose logs diamondpulse` and check that port 8000 is free. If live data is unavailable, use the archive and check connectivity to statsapi.mlb.com.

[MIT license](LICENSE) applies to the code. Third-party data and linked media remain subject to their respective rights.


---

If you found this repository useful, you can support [Shanmukh Sharma’s open-source work](https://buymeacoffee.com/shanmukhsharma).

[![Buy me a coffee](https://img.shields.io/badge/Buy_me_a_coffee-FFDD00?style=flat-square&logo=buymeacoffee&logoColor=000000)](https://buymeacoffee.com/shanmukhsharma)
