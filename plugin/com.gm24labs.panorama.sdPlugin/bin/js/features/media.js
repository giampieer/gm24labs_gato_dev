import path from "node:path";

import { connection, runAppleScript, sendToHelper, macState } from "../helper.js";
import { DATA, dataPath, PLUGIN_DIR, runCommand } from "../config.js";
import { time } from "../state.js";
import { visibleActions } from "../streamdeck.js";
import { min } from "../util.js";
import { SHORT_NAMES } from "./apps.js";
import { onMedia, sourceOf } from "./audio.js";

/* Gathers what is playing from three places, because none is enough alone:
   - CoreAudio says which apps are playing, but not what;
   - macOS (Now Playing) gives title, time and pause, but for a single source;
   - browsers mark which tabs are playing. */
const SCRIPT = path.join(PLUGIN_DIR, "bin/scripts/now-playing.jxa");

let nowPlaying = null;
const audibleTabs = new Map();
const tabsByApp = new Map();
let albumKey = "";
let albumVersion = 0;
let silentSince = 0;

export function onAudibleTabs(o) {
  audibleTabs.set(o.b, o.l);
}

/* the video or song of an app, with its position right now: null if it is not what is playing */
export function videoOf(b) {
  if (!nowPlaying || !b || !(nowPlaying.d > 0) || sourceOf(nowPlaying.b)?.[1] !== b) return null;
  const { d, play, pos, readAt } = nowPlaying;
  return { d, play, pos: min(d, pos + (play ? time - readAt : 0)) };
}

const cleanTitle = (t) => t.replace(/^\(\d+\)\s*/, "").replace(/ - YouTube( Music)?$/, "");

/* site and thumbnail of an address */
export function webInfo(url) {
  try {
    const u = new URL(url);
    const v = u.searchParams.get("v");
    const yt = /(^|\.)youtube\.com$/.test(u.hostname) && /^[\w-]{6,15}$/.test(v || "");
    return {
      s: u.hostname.replace(/^www\./, ""),
      cov: yt ? `https://i.ytimg.com/vi/${v}/hqdefault.jpg` : "",
    };
  } catch {
    return { s: "", cov: "" };
  }
}

const similar = (a, b) => {
  const [p, q] = [a, b].map((t) => cleanTitle(t).trim().toLowerCase());
  return !!p && !!q && (p === q || p.startsWith(q) || q.startsWith(p));
};

/* joins the three sources into a list of {id, b, t, s, d, pos, play, cov}. No side effects, so it is tested
   alone */
export function composeMedia({ playingApps, nowPlaying: np, audibleTabs: au, tabs, musicPlayers }) {
  const l = [];
  const seenSources = new Set();
  const name = (m) => {
    const n = path.basename(m[0], ".app");
    return SHORT_NAMES[n] || n;
  };
  const web = (m, t) => {
    const p = (tabs[m[1]] || []).find((q) => similar(q[0], t));
    return p ? webInfo(p[1]) : { s: "", cov: "" };
  };
  for (const b of playingApps) {
    const m = sourceOf(b);
    if (!m || seenSources.has(m[1])) continue;
    seenSources.add(m[1]);
    const base = { b: m[1], d: 0, pos: 0, play: true, cov: "" };
    if (m[2] === "mus" && musicPlayers[m[1]]) {
      l.push({ ...base, id: m[1], ...musicPlayers[m[1]] });
      continue;
    }
    const isNowPlaying = np?.t && sourceOf(np.b)?.[1] === m[1];
    const marked = au[m[1]] || [];
    if (isNowPlaying && (np.play || !marked.length)) {
      const w = web(m, np.t);
      l.push({ ...base, ...np, b: m[1], id: m[1] + "|" + np.t, s: np.s || w.s, cov: w.cov });
    }
    for (const t of marked) {
      if (isNowPlaying && np.play && similar(t, np.t)) continue;
      const w = web(m, t);
      l.push({ ...base, id: m[1] + "|" + t, t: cleanTitle(t), s: w.s, cov: w.cov });
    }
    if (!isNowPlaying && !marked.length) {
      l.push({ ...base, id: m[1], t: name(m), s: "" });
    }
  }
  if (!l.length && np?.t) {
    const m = sourceOf(np.b);
    if (m) {
      const w = web(m, np.t);
      l.push({ ...np, play: false, b: m[1], id: m[1] + "|" + np.t, s: np.s || w.s, cov: w.cov });
    }
  }
  return l;
}

async function readNowPlaying() {
  try {
    const o = JSON.parse(await runCommand("/usr/bin/osascript", ["-l", "JavaScript", SCRIPT]));
    nowPlaying = o && { ...o, readAt: time };
  } catch {
    nowPlaying = null;
  }
}

async function readMusic(b) {
  const r = await runAppleScript(
    `tell application id "${b}"
if player state is stopped then return ""
set t to current track
return (name of t) & linefeed & ${b === "com.apple.TV" ? "(show of t)" : "(artist of t)"} & linefeed & (duration of t) & linefeed & (player position) & linefeed & (player state as text)${b === "com.spotify.client" ? " & linefeed & (artwork url of t)" : ""}
end tell`,
    true,
  );
  const q = r.r.split("\n");
  if (!r.ok || q.length < 5) return null;
  const n = (t) => parseFloat(t.replace(",", ".")) || 0;
  const o = { t: q[0], s: q[1], d: n(q[2]), pos: n(q[3]), play: q[4] === "playing", cov: "" };
  if (b === "com.spotify.client") {
    o.d /= 1000;
    o.cov = q[5]?.startsWith("https://") ? q[5] : "";
  } else if (b === "com.apple.Music") {
    o.cov = await readAlbum(o.t + "|" + o.s);
  }
  return o;
}

/* the Music cover is written to a file; the number tells one album from another */
async function readAlbum(albumId) {
  const file = dataPath(DATA.ALBUM);
  if (albumId !== albumKey) {
    albumKey = albumId;
    const r = await runAppleScript(
      `set f to open for access (POSIX file "${file}") with write permission
set eof f to 0
tell application id "com.apple.Music" to set d to raw data of artwork 1 of current track
write d to f
close access f
return "ok"`,
      true,
    );
    if (r.ok) {
      albumVersion = Math.abs(albumVersion) + 1;
    } else {
      albumVersion = -Math.abs(albumVersion);
      await runAppleScript(`close access (POSIX file "${file}")`, true);
    }
  }
  return albumVersion > 0 ? file + "#" + albumVersion : "";
}

/* title and address of every browser tab */
async function readTabs(m) {
  const t = m[2] === "saf" ? "name" : "title";
  const r = await runAppleScript(
    `set r to ""
tell application id "${m[1]}"
repeat with w in windows
set a to ${t} of tabs of w
set b to URL of tabs of w
repeat with i from 1 to count of a
set r to r & (item i of a) & tab & (item i of b) & linefeed
end repeat
end repeat
end tell
return r`,
    true,
  );
  if (r.ok) {
    tabsByApp.set(
      m[1],
      r.r
        .split("\n")
        .map((q) => q.split("\t"))
        .filter((q) => q[1]),
    );
  }
}

let reading = false;

async function refreshMedia() {
  if (reading || !connection || !visibleActions.size) return;
  reading = true;
  try {
    await readNowPlaying();
    const apps = [...new Set(macState.playingApps.map(sourceOf).filter(Boolean))];
    const nowPlayingSource = sourceOf(nowPlaying?.b || "");
    const musicPlayers = {};
    await Promise.all(
      [...new Set([...apps, nowPlayingSource].filter(Boolean))].map(async (m) => {
        if (m[2] === "mus" && apps.includes(m)) {
          musicPlayers[m[1]] = await readMusic(m[1]);
        } else if (m[2] === "nav" || m[2] === "saf") {
          sendToHelper({ c: "audible", b: m[1] });
          await readTabs(m);
        }
      }),
    );
    const l = composeMedia({
      playingApps: macState.playingApps,
      nowPlaying,
      audibleTabs: Object.fromEntries(audibleTabs),
      tabs: Object.fromEntries(tabsByApp),
      musicPlayers,
    });
    /* after two minutes paused, it is no longer shown */
    if (l.some((m) => m.play)) {
      silentSince = 0;
    } else {
      silentSince ||= Date.now();
    }
    await onMedia({ l: silentSince && Date.now() - silentSince > 120000 ? [] : l });
  } finally {
    reading = false;
  }
}

export function startMedia() {
  let n = 0;
  /* with nothing playing, a look every three seconds is enough */
  setInterval(() => {
    if (macState.playingApps.length || n++ % 3 === 0) refreshMedia();
  }, 1200);
}
