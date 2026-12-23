import { SHORTCUT_KEYS, CLAUDE_KEYS } from "../catalog.js";
import { settings } from "../config.js";
import { drawIcon } from "../drawing/icons.js";
import { KEY_SIZE, drawRing, fillRoundRect, drawText } from "../drawing/canvas.js";
import { state, motion, pulse, smooth, time } from "../state.js";
import { micLevel } from "../features/audio.js";
import { currentAccount, drawAvatar, drawStar, currentUsage } from "../features/claude.js";
import { planMode } from "../features/iterm.js";
import { PI, TAU, shortNumber, colorCss, cos, max, min, sin, ease } from "../util.js";

/* Keys that do something in Claude Code or in macOS */
export function claudeKey(x, { id, cx, cy, i, idle, as }) {
  let name;
  if (id === "account") {
    const o = settings.acc.length > 1 && motion ? (settings.sel === 0 ? 1 : 0) : -1;
    if (o >= 0) {
      drawAvatar(x, o, cx + 22 + 4 * sin(time * 1.6), cy - 10, 23, 0.55);
    }
    drawAvatar(x, settings.sel, cx - (o >= 0 ? 9 : 0), cy + 4, 33);
    name = currentAccount().n;
  } else if (id === "tokens") {
    drawText(x, shortNumber(smooth.tok), cx, cy - 6, 33, "#fff", "center", 700, 132);
    for (let j = 0; j < 11; j++) {
      const h = 8 + 26 * (0.5 + 0.5 * sin(j * 1.7 + (currentUsage.s === 1 ? time * 2.2 : 0)));
      x.fillStyle = j === 10 ? as : "rgba(255,255,255,.55)";
      fillRoundRect(x, cx - 52 + j * 9.7, cy + 40 - h, 6.5, h, 2);
    }
  } else if (id === "ctx") {
    drawRing(x, cx, cy, 37, currentUsage.ctx, as, 9);
    drawText(x, shortNumber(currentUsage.ctk || 0), cx, cy + 8, 22, "#fff", "center", 700);
  } else if (id === "ok") {
    const n = currentUsage.s === 2;
    drawIcon(
      x,
      "ok",
      cx,
      cy,
      62,
      n ? "#5ee08f" : "rgba(255,255,255,.62)",
      n && motion ? min(1, 0.12 + ((time * 0.8) % 1) * 1.1) : 1,
    );
  } else if (id === "stop") {
    const s = 1 + 0.06 * sin(time * 3) * (currentUsage.s === 1 ? motion : 0);
    x.save();
    x.translate(cx, cy);
    x.scale(s, s);
    drawIcon(x, "stop", 0, 0, 62);
    x.restore();
    if (currentUsage.s === 1) {
      x.save();
      x.strokeStyle = as;
      x.lineWidth = 5;
      x.lineCap = "round";
      x.beginPath();
      x.arc(cx, cy, 43, time * 3, time * 3 + 1.4);
      x.stroke();
      x.restore();
    }
  } else if (id === "cont") {
    x.save();
    x.translate(cx, cy);
    x.rotate(-TAU * ease(max(0, ((time * 0.3 + 0.3) % 1) * 3 - 2)) * motion);
    drawIcon(x, "cont", 0, 0, 62);
    x.restore();
  } else if (id === "new") {
    x.save();
    x.translate(cx, cy);
    x.rotate((PI / 2) * ease(max(0, ((time * 0.35) % 1) * 3 - 2)) * motion);
    drawIcon(x, "add", 0, 0, 62);
    x.restore();
    drawStar(x, cx + 38, cy - 32, 12, as);
  } else {
    const q = (time * 0.28 + i * 0.17) % 1;
    drawIcon(
      x,
      CLAUDE_KEYS.find((c) => c[0] === id)[2],
      cx,
      cy + idle,
      62,
      "#fff",
      motion ? min(1, q * 2.6 + 0.02) : 1,
    );
    if (id === "plan" && planMode) {
      x.fillStyle = as;
      x.beginPath();
      x.arc(cx + 42, cy - 36, 8, 0, TAU);
      x.fill();
    }
  }
  return name;
}

export function shortcutKey(x, { id, cx, cy, x0, y0, i, idle, accent }) {
  const a = SHORTCUT_KEYS.find((c) => c[0] === id);
  if (id === "mic") {
    const l = state.mic ? micLevel : 0;
    drawIcon(x, "mic", cx, cy, 58 + 10 * l * motion);
    if (!state.mic) {
      x.strokeStyle = "#ff5147";
      x.lineWidth = 7;
      x.lineCap = "round";
      x.beginPath();
      x.moveTo(cx - 28, cy - 28);
      x.lineTo(cx + 28, cy + 28);
      x.stroke();
    }
  } else if (id === "rec") {
    drawIcon(x, "rec", cx, cy, 68);
    x.fillStyle = "#ff453a";
    const r = state.rec ? 13 + 5 * pulse(6) : 15 + 3 * motion * sin(time * 2);
    if (state.rec) {
      fillRoundRect(x, cx - r, cy - r, r * 2, r * 2, 5);
    } else {
      x.beginPath();
      x.arc(cx, cy, r, 0, TAU);
      x.fill();
    }
  } else if (id === "shot") {
    drawIcon(x, "shot", cx, cy, 64 - 10 * motion * pulse(2));
    const f = (time * 0.4) % 1;
    x.fillStyle = `rgba(255,255,255,${motion && f < 0.12 ? 0.7 * (1 - f / 0.12) : 0})`;
    x.fillRect(cx - 24, cy - 24, 48, 48);
    x.strokeStyle = "#fff";
    x.lineWidth = 5;
    x.beginPath();
    x.arc(cx, cy, 11, 0, TAU);
    x.stroke();
  } else if (id === "spot") {
    drawIcon(x, "spot", cx + 7 * motion * cos(time * 1.8), cy + 6 * motion * sin(time * 1.8), 62);
  } else if (id === "dark") {
    x.save();
    x.translate(cx, cy);
    x.rotate(0.25 * motion * sin(time * 1.4));
    drawIcon(x, "dark", 0, 0, 62, "#fff");
    x.restore();
    for (let j = 0; j < 3; j++) {
      x.fillStyle = colorCss(accent, 0.3 + 0.7 * pulse(3, j * 2));
      x.beginPath();
      x.arc(cx + 16 + j * 12, cy - 26 + j * 15, 3.5, 0, TAU);
      x.fill();
    }
  } else if (id === "emoji") {
    x.save();
    x.translate(cx, cy);
    x.rotate(0.2 * motion * sin(time * 2.2));
    drawIcon(x, "emoji", 0, 0, 64);
    x.restore();
  } else {
    const q = (time * 0.28 + i * 0.17) % 1;
    drawIcon(x, a[2], cx, cy + idle * 0.6, 62, "#fff", motion ? min(1, q * 2.6 + 0.02) : 1);
  }
  if (a[3]) {
    drawText(x, a[3], x0 + KEY_SIZE - 13, y0 + 25, 16, "rgba(255,255,255,.88)", "right", 500);
  }
}
