import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  ChartNoAxesColumn,
  Users,
  Star,
  Sun,
  Moon,
  MapPin,
  Trophy,
  EyeOff,
  Eye,
  ChevronLeft,
  ChevronRight,
  Radio,
  Play,
  Video,
  RefreshCw,
} from "lucide-react";
import * as charts from "echarts/core";
import { BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { Fans, Parks, Analyst, Reel, Field } from "./Extras";
import {
  today,
  archive,
  useLocal,
  useFeed,
  clock,
  pct,
  recap,
  pretty,
  palette,
} from "./store";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono";
import "./style.css";
charts.use([BarChart, GridComponent, TooltipComponent, SVGRenderer]);
const nav = [
  "Game day",
  "Players",
  "Standings",
  "Ballparks",
  "Fan zone",
  "Video lab",
];
const icons = [CalendarDays, Users, ChartNoAxesColumn, MapPin, Trophy, Video];
const currentYear = Number(today().slice(0, 4));
function Stamp({ feed }: any) {
  return (
    <small>
      {feed.loading
        ? "Loading…"
        : feed.error
          ? "MLB feed unavailable"
          : feed.source +
            (feed.at
              ? " · " +
                new Date(feed.at * 1000).toLocaleTimeString("en-US", {
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "")}
    </small>
  );
}
function Team({ t }: any) {
  return (
    <span className="mark" style={{ background: palette[t.abbr] || "#17688b" }}>
      {t.abbr}
    </span>
  );
}
function Bars({ data, labels }: { data: number[]; labels: string[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = charts.init(el.current, undefined, { renderer: "svg" });
    c.setOption({
      color: ["#36ae94"],
      grid: { left: 135, right: 44, top: 4, bottom: 4 },
      xAxis: { type: "value", show: false },
      yAxis: {
        type: "category",
        inverse: true,
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#899bae", fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          data,
          barWidth: 13,
          itemStyle: { borderRadius: 7 },
          label: { show: true, position: "right", color: "#859bb7" },
        },
      ],
    });
    const o = new ResizeObserver(() => c.resize());
    o.observe(el.current!);
    return () => {
      o.disconnect();
      c.dispose();
    };
  }, [JSON.stringify([data, labels])]);
  return <div ref={el} style={{ height: 250 }} />;
}
function Details({ g, day, picks, save }: any) {
  const clips = useFeed("highlights/" + g.id);
  const forecast = useFeed(
    "forecast?day=" + day + "&home=" + g.home.id + "&away=" + g.away.id,
  );
  const options = useFeed("features");
  const [ai, set] = useState("");
  const f = forecast.data?.training ? forecast.data : null;
  async function generate() {
    set("Generating…");
    try {
      const r = await fetch("/api/summary?day=" + day + "&game=" + g.id, {
        method: "POST",
      });
      set((await r.json()).summary || "Local model unavailable.");
    } catch {
      set("Local model unavailable.");
    }
  }
  return (
    <>
      <div className="split">
        <article>
          <div className="between">
            <h2>Inning by inning</h2>
            <a
              href={"https://www.mlb.com/gameday/" + g.id}
              target="_blank"
              rel="noreferrer"
            >
              MLB ↗
            </a>
          </div>
          {g.home.innings.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Club</th>
                    {g.home.innings.map((_: any, i: number) => (
                      <th key={i}>{i + 1}</th>
                    ))}
                    <th>R</th>
                    <th>H</th>
                    <th>E</th>
                  </tr>
                </thead>
                <tbody>
                  {[g.away, g.home].map((t) => (
                    <tr key={t.id}>
                      <td>{t.abbr}</td>
                      {t.innings.map((v: number, i: number) => (
                        <td key={i}>{v ?? "–"}</td>
                      ))}
                      <td>
                        <b>{t.score}</b>
                      </td>
                      <td>{t.hits}</td>
                      <td>{t.errors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Inning totals are unavailable.</p>
          )}
          <p>{recap(g)}</p>
          {options.data?.ai && g.state === "Final" && (
            <>
              <button onClick={generate} disabled={ai === "Generating…"}>
                Generate local AI recap
              </button>
              <p>{ai}</p>
            </>
          )}
          {g.state === "Preview" && Date.parse(g.time) > Date.now() && (
            <>
              <h3>Pick the winner</h3>
              {[g.away, g.home].map((t) => (
                <button
                  key={t.id}
                  disabled={!!picks[g.id]}
                  onClick={() => {
                    if (Date.parse(g.time) > Date.now())
                      save({ ...picks, [g.id]: { day, team: t.id } });
                  }}
                >
                  {picks[g.id]?.team === t.id ? "✓ " : ""}
                  {t.name}
                </button>
              ))}
            </>
          )}
        </article>
        <article>
          <h2>Pregame model</h2>
          {f ? (
            <>
              <div className="between">
                <b>
                  {g.away.abbr} {pct(1 - f.probability)}
                </b>
                <b>
                  {g.home.abbr} {pct(f.probability)}
                </b>
              </div>
              <div className="meter">
                <i style={{ width: pct(1 - f.probability) }} />
              </div>
              <p>
                {pct(f.accuracy)} accuracy on {f.test} earlier games · Brier{" "}
                {f.brier.toFixed(3)}
              </p>
              <small>
                Season form before {day} · {f.training} games
              </small>
            </>
          ) : (
            <p>
              {forecast.loading
                ? "Checking previous games…"
                : "Insufficient prior results."}
            </p>
          )}
        </article>
      </div>
      <div className="split">
        <article>
          <h2>News &amp; highlights</h2>
          {clips.data.slice(0, 5).map((h: any) => (
            <a
              className="clip"
              key={h.url}
              href={h.url}
              target="_blank"
              rel="noreferrer"
            >
              {h.duration !== "Read" && <Play />}
              {h.title}
              <small>{h.duration}</small>
            </a>
          ))}
          {!clips.data.length && (
            <p>
              {clips.loading
                ? "Looking for video…"
                : "No highlight links available."}
            </p>
          )}
        </article>
        <Analyst game={g} />
      </div>
      <Field id={g.id} />
    </>
  );
}
function PlayerHub({ feed, stars, watch, lineup, build }: any) {
  const [q, search] = useState(""),
    [stat, sort] = useState("homeRuns"),
    [pair, compare] = useState<number[]>([]);
  const players = feed.data
    .filter((p: any) =>
      (p.name + " " + p.team).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a: any, b: any) => Number(b[stat]) - Number(a[stat]));
  const top = players.slice(0, 8);
  const add = (arr: any[], p: any, set: any, max: number) =>
    set(
      arr.some((t) => t.id === p.id)
        ? arr.filter((t) => t.id !== p.id)
        : arr.length < max
          ? [...arr, p]
          : arr,
    );
  return (
    <>
      <article>
        <div className="between">
          <h2>Batting leaders</h2>
          <Stamp feed={feed} />
          <select
            aria-label="Metric"
            value={stat}
            onChange={(e) => sort(e.target.value)}
          >
            {["homeRuns", "avg", "rbi", "ops", "hits"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <p>
          Rank within the top 100 home run hitters. Choose two names to compare.
        </p>
        <input
          type="search"
          placeholder="Search player or club"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {top.length ? (
          <Bars
            labels={top.map((p: any) => p.name)}
            data={top.map((p: any) => Number(p[stat]))}
          />
        ) : (
          <p>No matching players.</p>
        )}
      </article>
      <div className="split">
        <article>
          <h2>Fantasy nine · {lineup.length}/9</h2>
          {lineup.map((p: any) => (
            <button key={p.id} onClick={() => add(lineup, p, build, 9)}>
              {p.name} ×
            </button>
          ))}
          {!lineup.length && <p>Add up to nine hitters from the table.</p>}
        </article>
        <article>
          <h2>Watchlist</h2>
          {stars.map((p: any) => (
            <button key={p.id} onClick={() => add(stars, p, watch, 100)}>
              {p.name} ×
            </button>
          ))}
          {!stars.length && <p>Star a player to save them here.</p>}
        </article>
      </div>
      <article>
        <h2>
          {pair.length
            ? "Comparison · " + pair.length + "/2"
            : "Player directory"}
        </h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Player",
                  "Team",
                  "AVG",
                  "HR",
                  "RBI",
                  "OPS",
                  "Save",
                  "Lineup",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ...feed.data.filter((p: any) => pair.includes(p.id)),
                ...players.filter((p: any) => !pair.includes(p.id)),
              ].map((p: any) => (
                <tr
                  key={p.id}
                  className={pair.includes(p.id) ? "selected" : ""}
                >
                  <td>
                    <button
                      onClick={() =>
                        compare(
                          pair.includes(p.id)
                            ? pair.filter((i) => i !== p.id)
                            : [...pair.slice(-1), p.id],
                        )
                      }
                    >
                      {p.name}
                    </button>
                  </td>
                  <td>{p.team}</td>
                  <td>{p.avg}</td>
                  <td>{p.homeRuns}</td>
                  <td>{p.rbi}</td>
                  <td>{p.ops}</td>
                  <td>
                    <button
                      aria-label={"Watch " + p.name}
                      onClick={() => add(stars, p, watch, 100)}
                    >
                      <Star
                        fill={
                          stars.some((t: any) => t.id === p.id)
                            ? "currentColor"
                            : "none"
                        }
                      />
                    </button>
                  </td>
                  <td>
                    <button
                      disabled={
                        lineup.length >= 9 &&
                        !lineup.some((t: any) => t.id === p.id)
                      }
                      onClick={() => add(lineup, p, build, 9)}
                    >
                      {lineup.some((t: any) => t.id === p.id)
                        ? "Remove"
                        : "Add"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </>
  );
}
function League({ feed, year }: any) {
  const [a, first] = useState(0),
    [b, second] = useState(0);
  const list = feed.data
    .slice()
    .sort((x: any, y: any) => Number(y.pct) - Number(x.pct));
  const home = list.find((t: any) => t.id === a) || list[0],
    away = list.find((t: any) => t.id === b) || list[1];
  const h = useFeed("season/history?year=" + year);
  const games = h.data.filter(
    (g: any) =>
      [g[2], g[3]].includes(home?.id) && [g[2], g[3]].includes(away?.id),
  );
  const wins = (id: number) =>
    games.filter(
      (g: any) => g[4] !== g[5] && (g[4] > g[5] ? g[2] : g[3]) === id,
    ).length;
  return (
    <>
      <article>
        <div className="between">
          <h2>Season series</h2>
          <Stamp feed={h} />
        </div>
        {home && away && (
          <div className="between">
            {[home, away].map((t, i) => (
              <div key={i}>
                <select
                  aria-label={"Team " + i}
                  value={t.id}
                  onChange={(e) => (i ? second : first)(Number(e.target.value))}
                >
                  {list.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <h3>
                  {home.id !== away.id
                    ? wins(t.id) + " wins"
                    : "Pick different clubs"}
                </h3>
              </div>
            ))}
          </div>
        )}
      </article>
      <article>
        <div className="between">
          <h2>MLB standings</h2>
          <Stamp feed={feed} />
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Club",
                  "W",
                  "L",
                  "PCT",
                  "Run differential",
                  "Division rank",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((t: any) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.wins}</td>
                  <td>{t.losses}</td>
                  <td>{t.pct}</td>
                  <td>{t.diff}</td>
                  <td>{t.rank}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </>
  );
}
function App() {
  const [page, go] = useState(0),
    [day, date] = useState(today()),
    [year, season] = useState(currentYear),
    [id, choose] = useState(0);
  const [light, theme] = useLocal("light", false),
    [hide, toggle] = useLocal("spoilers", false),
    [fav, star] = useLocal<any>("favorite", null);
  const [stars, watch] = useLocal<any[]>("stars", []),
    [lineup, build] = useLocal<any[]>("lineup", []),
    [picks, save] = useLocal<any>("picks", {});
  const feed = useFeed("games?day=" + day, day === today()),
    clubs = useFeed(page === 3 ? "season/teams?year=" + year : "");
  const players = useFeed(page === 1 ? "season/players?year=" + year : ""),
    standings = useFeed(page === 2 ? "season/standings?year=" + year : "");
  const favorite = (g: any) =>
    Number(g.away.id === fav?.id || g.home.id === fav?.id);
  const list = feed.data
    .slice()
    .sort((a: any, b: any) => favorite(b) - favorite(a));
  const g = list.find((x: any) => x.id === id) || list[0];
  function change(d: string) {
    if (d && d >= "2000-01-01" && d <= currentYear + 1 + "-12-31") {
      date(d);
      season(Math.min(+d.slice(0, 4), currentYear));
      choose(0);
    }
  }
  const step = (n: number) =>
    change(new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10));
  useEffect(() => {
    document.documentElement.className = light ? "light" : "";
  }, [light]);
  return (
    <>
      <header>
        <div className="brand">
          <img width="37" src="/mark.svg" />
          Diamond<span>Pulse</span>
        </div>
        <nav>
          {nav.map((n, i) => {
            const I = icons[i];
            return (
              <button
                key={n}
                className={page === i ? "on" : ""}
                onClick={() => go(i)}
              >
                <I />
                {n}
              </button>
            );
          })}
        </nav>
        <div className="controls">
          <button
            title="Spoiler mode"
            aria-pressed={hide}
            onClick={() => toggle(!hide)}
          >
            {hide ? <EyeOff /> : <Eye />}
          </button>
          <button title="Toggle theme" onClick={() => theme(!light)}>
            {light ? <Moon /> : <Sun />}
          </button>
        </div>
      </header>
      <main>
        <div className="between">
          <div>
            <small className="tag">MAJOR LEAGUE BASEBALL　 /　 {year}</small>
            <h1>{nav[page]}</h1>
          </div>
          {page === 0 ? (
            <div className="date">
              <button aria-label="Previous day" onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <input
                type="date"
                aria-label="Game date"
                min="2000-01-01"
                max={currentYear + 1 + "-12-31"}
                value={day}
                onChange={(e) => change(e.target.value)}
              />
              <button aria-label="Next day" onClick={() => step(1)}>
                <ChevronRight />
              </button>
              <button onClick={() => change(today())}>Today</button>
            </div>
          ) : page <= 3 ? (
            <select
              aria-label="Season"
              value={year}
              onChange={(e) => season(+e.target.value)}
            >
              {Array.from({ length: currentYear - 1999 }, (_, i) => (
                <option key={i}>{currentYear - i}</option>
              ))}
            </select>
          ) : null}
        </div>
        {hide && (
          <button className="notice" onClick={() => toggle(false)}>
            Spoiler mode · game scores, results and standings hidden. Reveal
          </button>
        )}
        {page === 0 && (
          <>
            <div className="between">
              <Stamp feed={feed} />
              <button onClick={() => change(archive)}>
                Explore July 4, 2025 <ChevronRight />
              </button>
            </div>
            {g ? (
              <>
                <div className="rail">
                  {list.map((t: any) => (
                    <button
                      key={t.id}
                      className={g.id === t.id ? "game active" : "game"}
                      onClick={() => choose(t.id)}
                    >
                      <small>
                        {favorite(t) ? "★ " : ""}
                        {t.state === "Preview" ? clock(t.time) : t.detail}
                      </small>
                      {[t.away, t.home].map((c) => (
                        <div key={c.id}>
                          <Team t={c} />
                          {c.abbr}
                          <b>{hide ? "–" : (c.score ?? "–")}</b>
                        </div>
                      ))}
                    </button>
                  ))}
                </div>
                <div className="hero">
                  <div className="copy">
                    <small>
                      <Radio />
                      {g.state === "Live" ? g.half + " " + g.inning : g.detail}
                      　 /　 {pretty(day)}
                    </small>
                    {[g.away, g.home].map((t) => (
                      <div className="club" key={t.id}>
                        <Team t={t} />
                        <h2>{t.name}</h2>
                        <b>{hide ? "–" : (t.score ?? "–")}</b>
                      </div>
                    ))}
                    <p>
                      <MapPin /> {g.venue}　{clock(g.time)}
                    </p>
                  </div>
                </div>
                {!hide && (
                  <Details
                    g={g}
                    key={g.id}
                    day={day}
                    picks={picks}
                    save={save}
                  />
                )}
              </>
            ) : (
              <div className="hero">
                <div className="copy">
                  <small>{pretty(day)}</small>
                  <h1>
                    {feed.loading
                      ? "Checking schedule…"
                      : feed.error
                        ? "Schedule unavailable"
                        : "No games scheduled"}
                  </h1>
                  <p>
                    {feed.error
                      ? "Check your connection or browse an archived slate."
                      : "Browse a past game or choose another date."}
                  </p>
                  <button className="action" onClick={() => change(archive)}>
                    Open archive <ChevronRight />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {page === 1 && (
          <PlayerHub
            feed={players}
            stars={stars}
            watch={watch}
            lineup={lineup}
            build={build}
          />
        )}
        {page === 2 && !hide && <League feed={standings} year={year} />}
        {page === 3 && (
          <>
            <Stamp feed={clubs} />
            <Parks
              clubs={clubs.data}
              fav={fav}
              setFav={star}
              games={day.startsWith(String(year)) ? list : []}
            />
          </>
        )}
        {page === 4 && (
          <Fans
            fav={fav}
            stars={stars}
            lineup={lineup}
            picks={hide ? {} : picks}
          />
        )}
        {page === 5 && <Reel />}
        <footer>
          DiamondPulse by Shanmukh Sharma · Independent fan project ·{" "}
          <a href="https://www.mlb.com/official-information/terms-of-use">
            MLB data terms
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
