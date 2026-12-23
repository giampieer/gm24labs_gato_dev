import { settings } from "../config.js";
import { drawIcon, appIcons } from "../drawing/icons.js";
import { KEY_SIZE, drawRing, fillRoundRect, drawText } from "../drawing/canvas.js";
import { motion, pulse, time } from "../state.js";
import { appState, appNames } from "../features/apps.js";
import { drawChat } from "../features/chat.js";
import { ACCOUNT_COLORS, limitProgress, drawAvatar, usageOf } from "../features/claude.js";
import { findEmulator, drawMobile } from "../features/emulators.js";
import { findDisplay, drawDisplay } from "../features/displays.js";
import { findTab, drawTab } from "../features/terminal.js";
import { TAU, colorCss, max, mix, sin } from "../util.js";

/* Keys that stand for something: an app, a chat, a tab, a display, an emulator or an account */
export function appKey(x, { id, cx, cy, x0, y0, idle }) {
  let name;
  /* a macOS icon fills 82 % of its image: this way it measures 100, like a folder */
  const s = 111;
  const q = appState(id);
  const A0 = x.globalAlpha;
  const ic = appIcons[id];
  const dimmed = q === "gone";
  const y = cy + idle * 0.6 * (dimmed ? 0 : 1);
  if (q === "gone") {
    x.setLineDash([9, 8]);
    x.lineDashOffset = -time * 12 * motion;
    x.strokeStyle = "rgba(255,255,255,.75)";
    x.lineWidth = 3;
    x.beginPath();
    x.roundRect(cx - 45, cy - 45, 90, 90, 21);
    x.stroke();
    x.setLineDash([]);
  }
  x.globalAlpha = A0 * (dimmed ? 0.3 : 1);
  if (ic) {
    x.drawImage(ic, cx - s / 2, y - s / 2, s, s);
  } else {
    const c = ACCOUNT_COLORS[(id.length * 7 + id.charCodeAt(0)) % 6];
    x.fillStyle = colorCss(mix(c, [0, 0, 0], 0.25));
    fillRoundRect(x, cx - 45, y - 45, 90, 90, 21);
    drawText(x, appNames[id][0].toUpperCase(), cx, y + 17, 48, "#fff", "center", 700);
  }
  x.globalAlpha = A0;
  if (dimmed) {
    x.fillStyle = "#8a3b12";
    x.beginPath();
    x.arc(cx + 34, cy + 30, 16, 0, TAU);
    x.fill();
    drawIcon(x, "hist", cx + 34, cy + 30, 21, "#fff", 1, 2.4);
    name = "No instalada";
  }
  if (q === "new") {
    x.fillStyle = "#1f8a4c";
    const z = 1 + 0.06 * motion * sin(time * 4);
    x.save();
    x.translate(cx + 30, cy - 37);
    x.scale(z, z);
    fillRoundRect(x, -32, -13, 64, 26, 13);
    drawText(x, "Nueva", 0, 6, 17, "#fff", "center", 700);
    x.restore();
  }
  if (q === "open") {
    x.fillStyle = "#fff";
    x.beginPath();
    x.arc(x0 + KEY_SIZE - 17, y0 + 18, 4.5 + motion * sin(time * 2.4), 0, TAU);
    x.fill();
  }
  return name;
}

export function chatKey(x, { cx, cy }) {
  drawChat(x, cx, cy - 2);
}

export function tabKey(x, { id, cx, cy, idle }) {
  const q = findTab(id);
  if (q) {
    drawTab(x, q, cx, cy - 4);
  } else {
    drawIcon(x, "term", cx, cy + idle, 58, "rgba(255,255,255,.7)");
  }
}

export function displayKey(x, { id, cx, cy, idle }) {
  const q = findDisplay(id);
  if (q) {
    drawDisplay(x, q, cx, cy - 2);
  } else {
    drawIcon(x, "desk", cx, cy + idle, 58, "rgba(255,255,255,.7)");
  }
}

export function emulatorKey(x, { id, cx, cy, idle }) {
  let name;
  const e = findEmulator(id);
  if (!e) {
    drawIcon(x, "mobile", cx, cy + idle, 58, "rgba(255,255,255,.7)");
  } else {
    const opening = !e.on && e.startedAt !== undefined && time - e.startedAt < 90;
    drawMobile(
      x,
      cx,
      cy + (e.tab ? 4 : 2) + idle * 0.5,
      e.tab ? 80 : 44,
      e.tab ? 60 : 76,
      e.a,
      e.on ? 2 : opening ? 1 : 0,
      0,
    );
    if (opening) {
      name = "Abriendo";
    }
  }
  return name;
}

export function accountKey(x, { id, cx, cy, idle }) {
  if (id === "add") {
    drawIcon(x, "add", cx, cy + idle, 56);
  } else if (settings.acc[id]) {
    const q = settings.acc[id];
    const v = limitProgress(id);
    const full = q.c === "limit" || q.c === "week";
    drawRing(
      x,
      cx,
      cy,
      43,
      q.c === "nodata" ? 0 : max(v[0], v[1]),
      full ? "#ff6b61" : colorCss(mix(ACCOUNT_COLORS[id % 6], [255, 255, 255], 0.35)),
      7,
    );
    drawAvatar(x, +id, cx, cy, 31 + motion * sin(time * 2 + +id));
    const nx = full ? "stop" : +id === settings.sel ? "ok" : 0;
    if (nx) {
      x.fillStyle = full ? "#c9302c" : +id === settings.sel ? "#1f8a4c" : "#4d565d";
      x.beginPath();
      x.arc(cx + 35, cy + 30, 15, 0, TAU);
      x.fill();
      drawIcon(x, nx, cx + 35, cy + 30, 20, "#fff", 1, 2.6);
    }
    if (usageOf(+id).s === 2) {
      x.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * pulse(5)})`;
      x.beginPath();
      x.arc(cx - 36, cy - 32, 8, 0, TAU);
      x.fill();
    }
  }
}
