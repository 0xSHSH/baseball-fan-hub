import { useEffect, useState } from "react";
export const archive = "2025-07-04";
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" }).format(
    new Date(),
  );
export function useLocal<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem("dp." + key) ?? "null") ?? initial;
    } catch {
      return initial;
    }
  });
  return [
    v,
    (next: T) => {
      set(next);
      localStorage.setItem("dp." + key, JSON.stringify(next));
    },
  ];
}
export function useFeed(path: string, refresh = false) {
  const [r, set] = useState<any>({});
  useEffect(() => {
    if (!path) return;
    let stopped = false,
      timer: number;
    const controller = new AbortController();
    async function load() {
      try {
        const resp = await fetch("/api/" + path, { signal: controller.signal });
        const json = await resp.json();
        if (!resp.ok) throw Error(json.detail || "Feed unavailable");
        if (!stopped) set({ ...json, path });
      } catch {
        if (!stopped) set({ path, error: true, data: [] });
      }
      if (refresh && !stopped) timer = window.setTimeout(load, 45000);
    }
    load();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, refresh]);
  return path && r.path === path ? r : { loading: true, data: [] };
}
export function pretty(d: string) {
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
export const clock = (t: string) =>
  new Date(t).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }) + " ET";
export const pct = (n: number) => (100 * n).toFixed(1) + "%";
export function recap(g: any) {
  const h = g.home,
    a = g.away;
  if (g.state === "Preview" || h.score == null || a.score == null)
    return (
      a.name + " visit " + h.name + " at " + g.venue + " · " + clock(g.time)
    );
  const lead = h.score > a.score ? h : a,
    other = h.score > a.score ? a : h;
  const high = Math.max(0, ...lead.innings);
  return h.score === a.score
    ? "Tied at " + h.score
    : lead.name +
        (g.state === "Final" ? " beat " : " lead ") +
        other.name +
        " " +
        lead.score +
        "–" +
        other.score +
        ". " +
        (high
          ? lead.abbr +
            " scored " +
            high +
            " in inning " +
            (lead.innings.indexOf(high) + 1) +
            "."
          : "");
}
export const palette: Record<string, string> = {
  BOS: "#ce3141",
  NYY: "#314870",
  WSH: "#bb243e",
  SF: "#f4773b",
  LAD: "#3078cf",
  BAL: "#e97531",
  CHC: "#3769ce",
  AZ: "#bb4655",
  ATL: "#b73249",
  CWS: "#626979",
  CIN: "#dc414c",
  CLE: "#ce4055",
  COL: "#8157bd",
  DET: "#dd7335",
  HOU: "#ee823e",
  KC: "#467eda",
  LAA: "#c53550",
  MIA: "#168cb8",
  MIL: "#cf9627",
  MIN: "#bf3448",
  NYM: "#f47b32",
  ATH: "#008363",
  PHI: "#d53e50",
  PIT: "#d99f27",
  SD: "#92642d",
  SEA: "#00868d",
  STL: "#cf3147",
  TB: "#4384be",
  TEX: "#3363bd",
  TOR: "#3973d4",
};
