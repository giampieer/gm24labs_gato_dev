import { runAppleScript, macState } from "../helper.js";
import { settings } from "../config.js";
import { drawRoundGlass } from "../drawing/glass.js";
import { STRIP_Y, drawBadge, drawText } from "../drawing/canvas.js";
import { ui, motion, time } from "../state.js";
import { ITERM, ASKS_PERMISSION } from "./iterm.js";
import { cycle, max, min, sin } from "../util.js";

/* every tab of every iTerm window, in order: {id, v window, n name, act is at the front, l lines}; a line is
   text or [[text, color], ...] */
export let tabs = [];
let selectedTab = null;
let scrollBack = 0;

const plainText = (r) => (typeof r === "string" ? r : r.map((q) => q[0]).join(""));

function onTerminal(o) {
  const front = tabs.find((p) => p.act)?.id;
  tabs = o.l.map((p) => {
    const v = tabs.find((q) => q.id === p.id);
    const tail = p.l.slice(-30).map(plainText).join("\n");
    return {
      ...p,
      tail,
      changedAt: v && v.tail !== tail ? time : (v?.changedAt ?? -9),
      asks: ASKS_PERMISSION.test(tail),
    };
  });
  const a = tabs.find((p) => p.act)?.id;
  if (a !== front || !tabs.some((p) => p.id === selectedTab)) {
    selectedTab = a ?? tabs[0]?.id;
    scrollBack = 0;
  }
}

/* All sessions in a single query, about three times per second. In JavaScript because AppleScript takes
   twice as long to trim the text; the last 6000 characters of each session are enough. */
const READ_ITERM = `function run() {
  const a = Application("com.googlecode.iterm2");
  const s = a.windows.tabs.sessions;
  const [ids, names, texts] = [s.id(), s.name(), s.contents()];
  const l = [];
  ids.forEach((v, i) => v.forEach((p, j) => p.forEach((id, k) =>
    l.push([id, i + 1, names[i][j][k], texts[i][j][k].slice(-6000)]))));
  return JSON.stringify({ front: a.currentWindow.currentSession.id(), l });
}`;

export function parseSessions(r) {
  const { front, l } = JSON.parse(r);
  return l.map(([id, v, n, x]) => ({
    id,
    v,
    n: (n || "").replace(/\s*\([^()]*\)$/, "").trim() || "Terminal",
    act: id === front,
    l: (x || "")
      .trimEnd()
      .split("\n")
      .map((q) => q.trimEnd())
      .slice(-150),
  }));
}

let reading = false;

export async function readTerminal() {
  if (reading) return;
  if (!macState.openApps.some((p) => p.endsWith("/iTerm.app"))) {
    tabs = [];
    return;
  }
  reading = true;
  const r = await runAppleScript(READ_ITERM, true, true);
  reading = false;
  if (r.ok) onTerminal({ l: parseSessions(r.r) });
}

/* live while the folder is open; when closed, only to tell whether Claude is waiting for permission */
export function startTerminal() {
  let n = 0;
  setInterval(() => {
    if (ui.view === "term" || (settings.iterm && n % 16 === 0)) readTerminal();
    n++;
  }, 250);
}

export function findTab(id) {
  return tabs.find((p) => String(p.id) === id);
}

function paintLines(ctx, p, x, y, w, h, s, lineHeight, start = 0) {
  const n = Math.floor(h / lineHeight);
  const tail = max(n, p.l.length - start);
  const l = p.l.slice(max(0, tail - n), tail);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.font = `600 ${s}px Menlo, monospace`;
  ctx.textAlign = "left";
  const m = ctx.measureText("M").width;
  l.forEach((r, i) => {
    let a = x;
    for (const [t, c] of typeof r === "string" ? [[r, "#e8eaed"]] : r) {
      if (a > x + w) break;
      ctx.fillStyle = c;
      ctx.fillText(t, a, y + lineHeight * (i + 0.78));
      a += t.length * m;
    }
    if (i === l.length - 1 && !start && (!motion || time % 1 < 0.55)) {
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.fillRect(min(a + 1, x + w - m), y + lineHeight * i + 1, m, lineHeight - 2);
    }
  });
  ctx.restore();
}

/* key: the last lines, at a readable size */
export function drawTab(ctx, p, cx, cy) {
  const w = 126;
  const h = 86;
  const a = cx - w / 2;
  const b = cy - h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(a, b, w, h, 12);
  ctx.fillStyle = "#0c0e11";
  ctx.fill();
  ctx.clip();
  paintLines(ctx, p, a + 7, b + 5, w - 10, h - 9, 10.5, 12.8);
  ctx.restore();
  if (p.asks) {
    drawBadge(ctx, a + w - 11, b + 9, "!", time);
  } else if (time - p.changedAt < 1.5) {
    /* something is being written there */
    ctx.fillStyle = `rgba(48,209,88,${0.75 + 0.25 * sin(time * 6) * motion})`;
    ctx.beginPath();
    ctx.arc(a + w - 4, b + 4, 5.5, 0, 7);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#0c0e11";
    ctx.stroke();
    ctx.fill();
  }
}

/* right half of the touch strip: the selected tab, wider */
export function drawTerminalDetail(ctx, x0) {
  const p = tabs.find((q) => q.id === selectedTab);
  if (!p) return;
  drawRoundGlass(ctx, x0 + 6, STRIP_Y + 5, 388, 90, 24, { tint: "rgba(8,9,12,.72)", edge: 8, shine: 0.8 });
  drawText(ctx, p.n, x0 + 22, STRIP_Y + 25, 15, "#fff", "left", 700, 230);
  drawText(
    ctx,
    scrollBack ? `${scrollBack} líneas atrás` : p.act ? "Al frente" : "Ventana " + p.v,
    x0 + 378,
    STRIP_Y + 25,
    14,
    "rgba(255,255,255,.85)",
    "right",
    500,
    120,
  );
  paintLines(ctx, p, x0 + 22, STRIP_Y + 31, 358, 58, 12, 14.5, scrollBack);
}

/* brings that tab to the front on the Mac */
export async function goToTab(id = selectedTab) {
  const p = tabs.find((q) => String(q.id) === String(id));
  if (!p || !/^[\w-]+$/.test(p.id)) return;
  selectedTab = p.id;
  scrollBack = 0;
  await runAppleScript(
    ITERM +
      `repeat with w in windows
repeat with t in tabs of w
repeat with s in sessions of t
if id of s is "${p.id}" then
select w
select t
select s
activate
return
end if
end repeat
end repeat
end repeat
end tell`,
    true,
  );
}

export function turnTerminal(i, k) {
  if (i === 2) {
    const j = tabs.findIndex((p) => p.id === selectedTab);
    selectedTab = tabs[cycle(max(0, j), k > 0 ? 1 : -1, tabs.length)]?.id;
    scrollBack = 0;
  } else {
    const p = tabs.find((q) => q.id === selectedTab);
    scrollBack = min(max(0, (p?.l.length ?? 0) - 4), max(0, scrollBack - k));
  }
}

/* dial 3 brings the tab to the front; dial 4 returns to the last lines */
export function pressTerminalDial(i) {
  if (i === 2) return goToTab();
  scrollBack = 0;
}
