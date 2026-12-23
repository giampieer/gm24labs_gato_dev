import { openTarget, sendToHelper, macState } from "../helper.js";
import { drawIcon } from "../drawing/icons.js";
import {
  STRIP_Y,
  CALL_RED,
  CALL_GREEN,
  drawDigits,
  drawAppIcon,
  fillRoundRect,
  drawText,
  drawMarquee,
} from "../drawing/canvas.js";
import { state, time } from "../state.js";
import { durationSince, call } from "./calls.js";
import { floor, max, min } from "../util.js";

/* monito_real_time: the buttons of the app at the front.
   front app: {n name, b identifier, p path, url, ti title, v video {d, pos, play}, menu [[text, key, [mods]], ...]} */
let frontApp = { n: "", b: "", p: "", url: "", ti: "", v: null, menu: [] };

export function onFrontAppChanged(o) {
  if (o.n !== frontApp.n) {
    group = 0;
    focus = { i: -1, t: -9 };
    lastAction = { t: -9, n: "" };
  }
  frontApp = o;
}

/* button: [icon or text, name, key code, modifiers] */
const MEETING = {
  Teams: [
    ["mic", "Micrófono"],
    ["video", "Cámara", 31, ["cmd", "shift"]],
    ["hangup", "Salir", 4, ["cmd", "shift"]],
    ["hand", "Levantar mano", 40, ["cmd", "shift"]],
    ["desk", "Compartir", 14, ["cmd", "shift"]],
    ["CC", "Subtítulos", 0, ["cmd", "shift"]],
  ],
  Zoom: [
    ["mic", "Micrófono"],
    ["video", "Cámara", 9, ["cmd", "shift"]],
    ["hangup", "Salir", 13, ["cmd"]],
    ["hand", "Levantar mano", 16, ["alt"]],
    ["desk", "Compartir", 1, ["cmd", "shift"]],
  ],
  Meet: [
    ["mic", "Micrófono"],
    ["video", "Cámara", 14, ["cmd"]],
    ["hangup", "Salir"],
    ["hand", "Levantar mano", 4, ["cmd", "ctrl"]],
    ["CC", "Subtítulos", 8, []],
  ],
  other: [
    ["mic", "Micrófono"],
    ["tel", "Ver llamada"],
    ["hangup", "Colgar"],
  ],
};
const APP_BUTTONS = [
  [
    /youtube\.com/,
    [
      ["-10", "Atrás", 38, []],
      ["play", "Reproducir", 40, []],
      ["+10", "Adelante", 37, []],
      ["CC", "Subtítulos", 8, []],
      ["area", "Pantalla completa", 3, []],
      ["next", "Siguiente", 45, ["shift"]],
    ],
  ],
  [
    /netflix\.com/,
    [
      ["-10", "Atrás", 123, []],
      ["play", "Reproducir", 49, []],
      ["+10", "Adelante", 124, []],
      ["next", "Saltar intro", 1, []],
      ["area", "Pantalla completa", 3, []],
      ["out", "Silenciar", 46, []],
    ],
  ],
  [
    /VSCode/,
    [
      ["play", "Ejecutar", 96, []],
      ["term", "Terminal", 50, ["ctrl"]],
      ["spot", "Buscar", 3, ["cmd", "shift"]],
      ["split", "Dividir", 42, ["cmd"]],
      ["commit", "Cambios", 5, ["ctrl", "shift"]],
      ["mission", "Comandos", 35, ["cmd", "shift"]],
    ],
  ],
  [
    /android\.studio/,
    [
      ["play", "Ejecutar", 15, ["ctrl"]],
      ["bug", "Depurar", 2, ["ctrl"]],
      ["stop", "Detener", 120, ["cmd"]],
      ["spot", "Buscar", 31, ["cmd", "shift"]],
      ["plan", "Ordenar código", 37, ["cmd", "alt"]],
    ],
  ],
  [
    /iterm2/,
    [
      ["add", "Pestaña nueva", 17, ["cmd"]],
      ["split", "Dividir", 2, ["cmd"]],
      ["compact", "Limpiar", 40, ["cmd"]],
      ["spot", "Buscar", 3, ["cmd"]],
    ],
  ],
  [
    /figma/i,
    [
      ["mouse", "Mover", 9, []],
      ["area", "Marco", 3, []],
      ["pen", "Pluma", 35, []],
      ["T", "Texto", 17, []],
      ["desk", "Rectángulo", 15, []],
      ["undo", "Deshacer", 6, ["cmd"]],
    ],
  ],
  [
    /WhatsApp/,
    [
      ["add", "Chat nuevo", 45, ["cmd"]],
      ["spot", "Buscar", 3, ["cmd"]],
      ["emoji", "Emojis", 49, ["cmd", "ctrl"]],
    ],
  ],
  [
    /teams/i,
    [
      ["chat", "Chat", 19, ["cmd"]],
      ["cal", "Calendario", 21, ["cmd"]],
      ["spot", "Buscar", 14, ["cmd"]],
    ],
  ],
];
/* an app without its own buttons: they come from its menu bar, which macOS allows reading with Accessibility */
const MENU_ICONS = [
  [/^nuev|^new/i, "add"],
  [/buscar|find/i, "spot"],
  [/deshacer|undo/i, "undo"],
  [/pantalla|screen/i, "area"],
  [/enviar|send|ejecutar|run/i, "play"],
];

let group = 0;
let perGroup = 3;
/* button marked with the dial */
let focus = { i: -1, t: -9 };
let lastAction = { t: -9, n: "" };

function inMeeting() {
  return call?.e === "active";
}

function buttons() {
  if (inMeeting()) {
    const k = Object.keys(MEETING).find((q) => call.app.startsWith(q));
    return MEETING[k || "other"];
  }
  const p = APP_BUTTONS.find((q) => q[0].test(frontApp.url || frontApp.b));
  return (
    p?.[1] ||
    (frontApp.menu || []).map(([t, k, m]) => [MENU_ICONS.find((q) => q[0].test(t))?.[1] || t, t, k, m])
  );
}

function currentGroup(w) {
  const l = buttons();
  /* if they all fit, they share the width */
  const n = max(3, min(l.length, floor((w - 10) / 56)));
  const g = max(1, Math.ceil(l.length / n));
  perGroup = n;
  return { l: l.slice((group % g) * n, (group % g) * n + n), n, g };
}

function drawButton(ctx, b, a, y, w, h) {
  const touchFade = max(0, 1 - (time - lastAction.t) / 0.35) * (lastAction.n === b[1]);
  const muted = b[0] === "mic" && !state.mic;
  ctx.fillStyle =
    b[0] === "hangup" ? CALL_RED : muted ? "#fff" : `rgba(255,255,255,${0.17 + 0.4 * touchFade})`;
  fillRoundRect(ctx, a, y, w, h, 15);
  const cx = a + w / 2;
  const cy = y + h / 2;
  const c = muted ? CALL_RED : "#fff";
  if (b[0] === "play" && frontApp.v?.play && !inMeeting()) {
    ctx.fillStyle = "#fff";
    fillRoundRect(ctx, cx - 10, cy - 12, 7, 24, 2.5);
    fillRoundRect(ctx, cx + 3, cy - 12, 7, 24, 2.5);
  } else if (b[0] === "play") {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 12);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx - 8, cy + 12);
    ctx.closePath();
    ctx.fill();
  } else if (b[0] === "hangup") {
    ctx.save();
    ctx.translate(cx, cy + 3);
    ctx.rotate(2.36);
    drawIcon(ctx, "tel", 0, 0, 28, "#fff", 1, 2.4);
    ctx.restore();
  } else if (/^[a-z]{2,}$/.test(b[0])) {
    drawIcon(ctx, b[0], cx, cy, 28, c, 1, 2.2);
    if (muted) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 12);
      ctx.lineTo(cx + 12, cy + 12);
      ctx.stroke();
    }
  } else {
    drawText(ctx, b[0], cx, cy + 6, b[0].length > 4 ? 13 : 18, "#fff", "center", 700, w - 6);
  }
}

/* no buttons: say why. Without Accessibility menus cannot be read, and that is not the app's fault */
export function noButtonsMessage() {
  if (!frontApp.n) return ["Sin app", "al frente"];
  if (!macState.ax) return ["Falta permiso", "Accesibilidad"];
  return ["No soporta la app", frontApp.n];
}

function drawNoButtons(ctx, x0, w) {
  const [a, b] = noButtonsMessage();
  drawAppIcon(ctx, frontApp.p, frontApp.n, x0 + 34, STRIP_Y + 48, 44, "desk");
  drawText(ctx, a, x0 + 64, STRIP_Y + 42, 15, "rgba(255,255,255,.9)", "left", 600, w - 72);
  drawMarquee(ctx, b, x0 + 64, STRIP_Y + 65, w - 72, 19, 700);
}

/* takes one section or several in a row: the wider, the more buttons */
export function drawMonito(ctx, x0, w) {
  if (!buttons().length) return drawNoButtons(ctx, x0, w);
  const r = inMeeting();
  const { l, n, g } = currentGroup(w);
  drawAppIcon(ctx, r ? call.p : frontApp.p, r ? call.app : frontApp.n, x0 + 23, STRIP_Y + 17, 24, "desk");
  const recent = time - lastAction.t < 1.2;
  const rightSpace = r || frontApp.v ? 58 : g > 1 ? 14 + g * 8 : 8;
  drawMarquee(
    ctx,
    recent ? lastAction.n : r ? call.app : frontApp.ti || frontApp.n || "Sin app",
    x0 + 41,
    STRIP_Y + 23,
    w - 49 - rightSpace,
    16,
    700,
  );
  if (r) {
    drawDigits(ctx, durationSince(call.t0), x0 + w - 10, STRIP_Y + 23, 15, CALL_GREEN, "right", 600);
  } else if (frontApp.v) {
    const m = floor(frontApp.v.pos / 60);
    drawDigits(
      ctx,
      `${m}:${String(floor(frontApp.v.pos % 60)).padStart(2, "0")}`,
      x0 + w - 10,
      STRIP_Y + 23,
      15,
      "#fff",
      "right",
      600,
    );
  } else {
    for (let i = 0; g > 1 && i < g; i++) {
      ctx.fillStyle = i === group % g ? "#fff" : "rgba(255,255,255,.4)";
      fillRoundRect(ctx, x0 + w - 8 - (g - i) * 8, STRIP_Y + 14, 5, 5, 2.5);
    }
  }
  const bw = (w - 16 - (n - 1) * 6) / n;
  l.forEach((b, i) => drawButton(ctx, b, x0 + 8 + i * (bw + 6), STRIP_Y + 34, bw, 46));
  const m = focus.i - (group % g) * n;
  if (m >= 0 && m < l.length && time - focus.t < 8) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x0 + 9.5 + m * (bw + 6), STRIP_Y + 35.5, bw - 3, 43, 13.5);
    ctx.stroke();
  }
  if (frontApp.v && !r) {
    ctx.fillStyle = "rgba(255,255,255,.28)";
    fillRoundRect(ctx, x0 + 10, STRIP_Y + 86, w - 20, 4, 2);
    ctx.fillStyle = "#fff";
    fillRoundRect(ctx, x0 + 10, STRIP_Y + 86, max(4, (w - 20) * min(1, frontApp.v.pos / frontApp.v.d)), 4, 2);
  }
}

function perform(b) {
  if (!b) return;
  lastAction = { t: time, n: b[1] };
  if (b[0] === "mic") {
    /* mutes the Mac microphone: it works in every app and its state is always known */
    sendToHelper({ c: "mic", v: state.mic });
    state.mic = !state.mic;
    lastAction.n = state.mic ? "Micrófono abierto" : "Silenciado";
    return;
  }
  if (b[0] === "tel") return openTarget(call.p);
  sendToHelper({
    c: "remote",
    b: inMeeting() ? call.p : frontApp.b,
    t: b[1],
    k: b[2],
    m: b[3] || [],
    hangup: b[0] === "hangup",
  });
}

export function touchMonito(x, y, w) {
  const { l, n } = currentGroup(w);
  if (y < 32) {
    group++;
    return;
  }
  perform(l[floor(((x - 8) / (w - 16)) * n)]);
}

/* on a video the dial skips back and forth; elsewhere it marks a button and pressing uses it */
export function turnMonito(k) {
  const l = buttons();
  if (frontApp.v && !inMeeting()) return perform(l[k > 0 ? 2 : 0]);
  if (!l.length) return;
  focus = { i: min(l.length - 1, max(0, time - focus.t < 8 ? focus.i + k : 0)), t: time };
  group = floor(focus.i / perGroup);
  lastAction = { t: time - 0.36, n: l[focus.i][1] };
}

export function pressMonito() {
  const l = buttons();
  if (time - focus.t < 8 && l[focus.i]) {
    focus.t = time;
    return perform(l[focus.i]);
  }
  perform(l.find((b) => b[0] === "play") || l[0]);
}
