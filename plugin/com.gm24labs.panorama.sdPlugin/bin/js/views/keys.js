import { SHORTCUT_KEYS, CLAUDE_KEYS } from "../catalog.js";
import { settings } from "../config.js";
import { keysAccent, paintBackground } from "../drawing/background.js";
import { drawIcon } from "../drawing/icons.js";
import { KEY_SIZE, keyBackgroundX, keyBackgroundY, keyX, keyY, drawText } from "../drawing/canvas.js";
import { drawRoundGlass } from "../drawing/glass.js";
import { state, ui, motion, pulse, time } from "../state.js";
import { appNames } from "../features/apps.js";
import { chat } from "../features/chat.js";
import { findEmulator } from "../features/emulators.js";
import { findDisplay } from "../features/displays.js";
import { findTab } from "../features/terminal.js";
import { TAU, colorCss, cos, floor, max, min, sin, ease } from "../util.js";
import { visibleKeys, pageCount } from "../features/folders.js";
import { shortcutKey, claudeKey } from "./actionKeys.js";
import { drawFolderKey } from "./folderKeys.js";
import { appKey, chatKey, accountKey, emulatorKey, displayKey, tabKey } from "./contentKeys.js";

function keyName(k) {
  const a = k.split(":")[0];
  const b = k.slice(a.length + 1);
  if (k === "back") return "Volver";
  if (k === "more") return "Más";
  if (a === "f")
    return {
      claude: "Claude",
      apps: "Apps",
      shortcuts: "Atajos",
      emu: "Emuladores",
      displays: "Pantallas",
      term: "Terminal",
      fav: "Mis apps",
    }[b];
  if (a === "w") return chat.n || "Elige un chat";
  if (a === "t") return findTab(b)?.n || "Abre iTerm";
  if (a === "p") return findDisplay(b)?.n || "Sin pantallas";
  if (a === "e") return findEmulator(b)?.n || "Sin emuladores";
  if (a === "a") return appNames[b];
  if (a === "u") return b === "add" ? "Agregar" : settings.acc[b] ? settings.acc[b].n : "";
  if (a === "c") return CLAUDE_KEYS.find((c) => c[0] === b)[1];
  if (a === "s") {
    if (b === "mic") return state.mic ? "Micrófono" : "Silenciado";
    if (b === "rec" && state.rec) return "Grabando";
    return SHORTCUT_KEYS.find((c) => c[0] === b)[1];
  }
  return "";
}

/* one drawing per key type; if it returns a text, it replaces the name */
const DRAWINGS = {
  f: drawFolderKey,
  a: appKey,
  w: chatKey,
  t: tabKey,
  p: displayKey,
  e: emulatorKey,
  u: accountKey,
  c: claudeKey,
  s: shortcutKey,
};

/* size of icons and folders; the key name does not change */
const ICON_SCALE = 1.1;

export function drawKey(x, i) {
  const x0 = keyX(i);
  const y0 = keyY(i);
  const cx = x0 + 75;
  x.save();
  x.beginPath();
  x.rect(x0, y0, KEY_SIZE, KEY_SIZE);
  x.clip();
  x.save();
  x.translate(x0, y0);
  x.scale(1.25, 1.25);
  x.translate(-keyBackgroundX(i), -keyBackgroundY(i));
  paintBackground(x, keyBackgroundX(i), keyBackgroundY(i), 120, 120, 0);
  x.restore();
  const fl = ui.flip;
  let list = visibleKeys();
  let origin = ui;
  let sc = 1;
  let al = 1;
  if (fl && motion) {
    /* folder change: the old shrinks and the new arrives, starting at the pressed key */
    const o = fl.o;
    const d = Math.hypot((i % 4) - (o % 4), floor(i / 4) - floor(o / 4));
    const p = min(1, max(0, (time - fl.t - d * 0.025) / 0.26));
    if (p < 0.35) {
      list = fl.old;
      origin = fl;
      al = 1 - p / 0.35;
      sc = 1 - 0.12 * (p / 0.35);
    } else {
      al = ease((p - 0.35) / 0.65);
      sc = 0.84 + 0.16 * al;
    }
  }
  const k = list[i];
  if (!k) {
    x.restore();
    return;
  }
  const pr = ui.press[k];
  let bs = 1;
  if (pr !== undefined) {
    const q = (time - pr) / 0.7;
    if (q < 1 && motion) {
      bs = 1 - 0.2 * Math.exp(-q * 5.5) * cos(q * 13);
    } else {
      delete ui.press[k];
    }
  }
  x.globalAlpha = al;
  x.translate(cx, y0 + 75);
  x.scale(sc, sc);
  x.translate(-cx, -y0 - 75);
  const accent = keysAccent();
  const t = k.split(":")[0];
  const id = k.slice(t.length + 1);
  const cy = y0 + 61;
  const ph = i * 0.9;
  const idle = motion ? sin(time * 1.5 + ph) * 2.4 * motion : 0;
  let label = keyName(k);
  if (pr !== undefined && motion) {
    /* on press, a drop of glass appears under the icon and leaves */
    const q = min(1, (time - pr) / 0.6);
    const e = 1 - 0.22 * Math.exp(-q * 6) * cos(q * 12);
    x.save();
    x.globalAlpha *= 1 - q ** 2;
    drawRoundGlass(x, cx - 58 * e, cy - 50 * e, 116 * e, 100 * e, 32, {
      tint: "rgba(255,255,255,.16)",
      edge: 9,
      shine: 0.8,
    });
    x.restore();
  }
  x.save();
  x.translate(cx, cy);
  x.scale(bs * ICON_SCALE, bs * ICON_SCALE);
  x.translate(-cx, -cy);
  if (k === "back") {
    drawIcon(x, "back", cx - 5 * pulse(2.4) * motion, cy, 62);
  } else if (k === "more") {
    for (let j = 0; j < 3; j++) {
      x.fillStyle = "#fff";
      x.beginPath();
      x.arc(cx - 24 + j * 24, cy - 7 * motion * max(0, sin(time * 3.2 - j * 0.7)), 7, 0, TAU);
      x.fill();
    }
    label = `Más ${origin.sub + 1}/${pageCount(origin.view)}`;
  } else {
    label = DRAWINGS[t](x, { id, cx, cy, x0, y0, i, ph, idle, accent, as: colorCss(accent) }) ?? label;
  }
  x.restore();
  const g = x.createLinearGradient(0, y0 + 96, 0, y0 + 150);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,.34)");
  x.fillStyle = g;
  x.fillRect(x0, y0 + 96, KEY_SIZE, 54);
  drawText(x, label, cx, y0 + 136, 21, "#fff", "center", 600, 138);
  x.restore();
}
