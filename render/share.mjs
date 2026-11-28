/** 記録（localStorage）と共有文。形は DESIGN.md §7。日付は実行時の JST。 */
import { shareLine } from "./strings.mjs";

export const STORAGE_KEY = "takeuma-kakekko:v1";
export const KEEP_DAYS = 14;

export function getJstDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const pick = (type) => Number(parts.find((p) => p.type === type)?.value);
  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const dateJst = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { dateJst, year, month, day };
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function validTrace(t) {
  return (
    t &&
    t.v === 1 &&
    Array.isArray(t.xs) &&
    t.xs.length > 1 &&
    t.xs.every((n) => Number.isFinite(n)) &&
    Array.isArray(t.steps) &&
    Array.isArray(t.falls)
  );
}

function cleanBest(b) {
  if (!b || !Number.isFinite(b.time) || b.time <= 0 || !validTrace(b.trace)) return null;
  return { time: b.time, falls: Math.max(0, Math.floor(Number(b.falls) || 0)), trace: b.trace };
}

export function emptyStore() {
  return { muted: false, cue: true, days: {}, lastDay: null };
}

export function normalizeStore(raw) {
  const out = emptyStore();
  if (!raw || typeof raw !== "object") return out;
  out.muted = raw.muted === true;
  out.cue = raw.cue !== false;
  if (raw.days && typeof raw.days === "object") {
    for (const [k, v] of Object.entries(raw.days)) {
      if (!DAY_RE.test(k) || !v || typeof v !== "object") continue;
      const best = cleanBest(v.best);
      const runs = Math.max(0, Math.floor(Number(v.runs) || 0));
      if (!best && runs === 0) continue;
      out.days[k] = { best, runs };
    }
  }
  out.lastDay = DAY_RE.test(raw.lastDay || "") && out.days[raw.lastDay] ? raw.lastDay : null;
  return out;
}

export function loadStore(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

export function saveStore(store, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function pruneDays(store, keep = KEEP_DAYS) {
  const keys = Object.keys(store.days).sort();
  while (keys.length > keep) delete store.days[keys.shift()];
  if (store.lastDay && !store.days[store.lastDay]) store.lastDay = keys.length ? keys[keys.length - 1] : null;
  return store;
}

export function totalRuns(store) {
  return Object.values(store.days).reduce((n, d) => n + (d.runs || 0), 0);
}

/** 走行中に見せる「前のベスト」。今日のがあれば今日、なければ今日より前の日で最新。 */
export function ghostBestFor(store, dateJst) {
  const today = store.days[dateJst]?.best;
  if (today) return { ...today, label: "today", day: dateJst };
  const past = Object.keys(store.days)
    .filter((k) => k < dateJst && store.days[k].best)
    .sort();
  if (!past.length) return null;
  const day = past[past.length - 1];
  return { ...store.days[day].best, label: "prev", day };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function compactTrace(trace) {
  return {
    v: 1,
    dt: trace.dt,
    xs: trace.xs.map(round2),
    steps: trace.steps.map(([t, s]) => [round2(t), s]),
    falls: trace.falls.map(round2),
    time: round2(trace.time ?? 0),
  };
}

/** ゴールした走りだけ記録する。時間切れ・れんしゅう・0 完走は書かない。 */
export function recordRun(store, dateJst, run) {
  if (!run || run.practice || !run.finished || !Number.isFinite(run.time) || run.time <= 0 || !validTrace(run.trace)) {
    return { saved: false, isBest: false, store };
  }
  const day = store.days[dateJst] || { best: null, runs: 0 };
  const prev = day.best;
  const isBest = !prev || run.time < prev.time || (run.time === prev.time && run.falls < prev.falls);
  day.runs += 1;
  if (isBest) day.best = { time: run.time, falls: run.falls, trace: compactTrace(run.trace) };
  store.days[dateJst] = day;
  store.lastDay = dateJst;
  pruneDays(store);
  return { saved: true, isBest, store };
}

export function setPrefs(store, patch) {
  if (typeof patch.muted === "boolean") store.muted = patch.muted;
  if (typeof patch.cue === "boolean") store.cue = patch.cue;
  return store;
}

export function shareText(dateObj, time, gradeId) {
  return shareLine(dateObj, time, gradeId);
}

export function sharePageUrl(loc = globalThis.location) {
  if (!loc || loc.protocol === "file:" || !loc.origin || loc.origin === "null") return "";
  let path = String(loc.pathname || "/");
  path = path.replace(/\/index\.html$/i, "/");
  return `${loc.origin}${path || "/"}`;
}

export function tweetShareUrl({ text, url = "" }) {
  const params = new URLSearchParams();
  if (text) params.set("text", text);
  if (url) params.set("url", url);
  return `https://twitter.com/intent/tweet?${params.toString()}`;
}

export function lineShareUrl({ text, url = "" }) {
  const body = [text, url].filter(Boolean).join("\n");
  return `https://line.me/R/share?text=${encodeURIComponent(body)}`;
}
