import { WIDGET } from "../catalog.js";
import { settings, saveSettings } from "../config.js";
import { stripAccent } from "../drawing/background.js";
import { drawBrightness, drawOutput } from "./levels.js";
import { drawIcon } from "../drawing/icons.js";
import {
  STRIP_Y,
  drawRing,
  drawDigits,
  drawEmpty,
  fillRoundRect,
  drawText,
  drawMarquee,
} from "../drawing/canvas.js";
import { state, ui, motion, currentPage, wrapPage, position, time } from "../state.js";
import { macState } from "../helper.js";
import { savings, drawSavings } from "./savings.js";
import { trackColor, drawMosaic, micLevel, currentTrack, tracks, trackPosition } from "./audio.js";
import { selectedDevice, isConnected, sortedDevices } from "./bluetooth.js";
import { drawClaude } from "./claude.js";
import { drawWeather, forecast, locationDenied } from "./weather.js";
import { ZONES } from "./clock.js";
import { call, isCallVisible } from "./calls.js";
import { drawMonito } from "./monito.js";
import { tabs } from "./terminal.js";
import { sendEvent, visibleActions } from "../streamdeck.js";
import { drawSystem, system } from "./system.js";
import { cycle, colorCss, floor, max, min, round, sin, ease } from "../util.js";

/* the touch strip has four 200 x 100 sections, one per dial; each page keeps its four widgets in
   settings.widgetsByPage */
/* [id, name, what turning does, what pressing does]: works the same under any of the four dials */
export const WIDGETS = [
  [WIDGET.BRIGHTNESS, "Brillo", "brillo", "mínimo o normal"],
  [WIDGET.OUTPUT, "Salida", "volumen", "silenciar"],
  [WIDGET.NOW_PLAYING, "Sonando", "elegir audio, o pista si hay uno", "pausar o seguir"],
  [WIDGET.MONITO, "monito_real_time", "avanzar el video o elegir botón", "usar el botón"],
  [WIDGET.MIC, "Micrófono", "nivel", "silenciar"],
  [WIDGET.CLAUDE, "Claude", "cambiar de cuenta", "sesión nueva"],
  [WIDGET.BLUETOOTH, "Bluetooth", "elegir dispositivo", "conectar o desconectar"],
  [WIDGET.CLOCK, "Hora", "cambiar de ciudad", "volver a tu hora"],
  [WIDGET.MAC, "Mac", "procesador, red, memoria, batería", "abrir Monitor de Actividad"],
  [WIDGET.WEATHER, "Clima", "cambiar la hora", "hoy o mañana"],
  [WIDGET.SAVINGS, "Ahorro", "cambiar de mes", "total o cambio del mes"],
];

export function sections(p = currentPage()) {
  const s = settings.widgetsByPage[p];
  return callBorrowsSection(p) ? [...s.slice(0, 3), WIDGET.MONITO] : s;
}

/* during a call, if no section shows monito, the fourth lends it its place to keep the call buttons at hand */
function callBorrowsSection(p = currentPage()) {
  return isCallVisible() && call.e === "active" && !settings.widgetsByPage[p].includes(WIDGET.MONITO);
}

/* an incoming call covers the touch strip until it is answered */
export function callOnTop() {
  return isCallVisible() && call.e === "incoming";
}

/* something takes the widget's place: the terminal or a call */
export function isSectionCovered(i) {
  return i > 1 && ((ui.view === "term" && tabs.length > 0) || callOnTop());
}

const transitions = {};

/* the Stream Deck app shows this help for each dial */
export function describeDial(dialContext, i) {
  const [, n, turnHint, pressHint] = WIDGETS.find((q) => q[0] === sections()[i]) || WIDGETS[0];
  sendEvent({
    event: "setTriggerDescription",
    context: dialContext,
    payload: {
      rotate: `${n}: ${turnHint} (hundido: otro widget)`,
      push: pressHint,
      touch: n === "monito_real_time" ? "botón tocado" : pressHint,
      longTouch: "otro widget",
    },
  });
}

/* Mac in a narrow section: one measure at a time */
let macView = 0;

export function turnMac(d) {
  macView = cycle(macView, d, system.bat < 0 ? 3 : 4);
}

export function setWidget(i, w, direction = 1) {
  const s = settings.widgetsByPage[currentPage()];
  if (s[i] === w) return;
  transitions[i] = { de: s[i], t: time, s: direction };
  s[i] = w;
  saveSettings();
  for (const [c, v] of visibleActions) {
    if (v.k === "Encoder") describeDial(c, v.i);
  }
}

export function cycleWidget(i, d) {
  if (i === 3 && callBorrowsSection()) {
    call.visible = false;
    return;
  }
  const j = WIDGETS.findIndex((q) => q[0] === sections()[i]);
  setWidget(i, WIDGETS[cycle(max(0, j), d, WIDGETS.length)][0], d);
}

function drawNowPlayingWidget(ctx, x) {
  if (state.none) {
    drawIcon(ctx, "out", x + 42, STRIP_Y + 48, 44, "rgba(255,255,255,.8)");
    drawText(ctx, "Nada suena", x + 78, STRIP_Y + 54, 18, "#fff", "left", 700, 112);
    return;
  }
  const t = tracks[currentTrack];
  drawMosaic(ctx, x + 12, STRIP_Y + 12, 66);
  drawMarquee(ctx, t[1], x + 94, STRIP_Y + 34, 98, 17, 700);
  drawText(ctx, t[2], x + 94, STRIP_Y + 55, 14, "rgba(255,255,255,.9)", "left", 500, 98);
  ctx.fillStyle = "rgba(255,255,255,.28)";
  fillRoundRect(ctx, x + 94, STRIP_Y + 68, 94, 6, 3);
  ctx.fillStyle = state.play ? colorCss(trackColor()) : "#fff";
  fillRoundRect(ctx, x + 94, STRIP_Y + 68, t[3] ? max(6, 94 * min(1, trackPosition / t[3])) : 94, 6, 3);
}

function drawMicWidget(ctx, x) {
  const v = macState.micv ?? 0.7;
  drawIcon(ctx, "mic", x + 34, STRIP_Y + 32, 36, state.mic ? "#fff" : "#ff6b61");
  drawText(ctx, state.mic ? "Micrófono" : "Silenciado", x + 60, STRIP_Y + 27, 16, "#fff", "left", 600);
  drawDigits(ctx, round(v * 100) + "%", x + 60, STRIP_Y + 50, 20);
  for (let i = 0; i < 20; i++) {
    const h = state.mic ? 4 + 18 * min(1, micLevel * 1.6) * Math.abs(sin(time * 4 + i * 0.9)) * motion : 4;
    ctx.fillStyle = i < v * 20 ? "#fff" : "rgba(255,255,255,.3)";
    fillRoundRect(ctx, x + 16 + i * 8.6, STRIP_Y + 76 - h / 2, 5, h, 2.5);
  }
}

function drawBluetoothWidget(ctx, x) {
  const d = selectedDevice || sortedDevices()[0];
  if (!d || !settings.btOn) {
    drawIcon(ctx, "gen", x + 42, STRIP_Y + 48, 44, "rgba(255,255,255,.8)");
    drawText(
      ctx,
      settings.btOn ? "Nada conectado" : "Apagado",
      x + 74,
      STRIP_Y + 54,
      16,
      "#fff",
      "left",
      700,
      118,
    );
    return;
  }
  const on = isConnected(d);
  const hasBattery = on && d.s !== "nobat";
  drawRing(
    ctx,
    x + 44,
    STRIP_Y + 48,
    29,
    hasBattery ? d.b : 0,
    d.s === "low" ? "#ff6b61" : colorCss(stripAccent()),
    6,
  );
  drawIcon(ctx, d.g, x + 44, STRIP_Y + 48, 30, "#fff", 1, 2);
  drawText(ctx, d.n, x + 86, STRIP_Y + 40, 17, "#fff", "left", 700, 106);
  if (hasBattery) {
    drawDigits(ctx, round(d.b * 100) + "%", x + 86, STRIP_Y + 68, 24);
  } else {
    drawText(
      ctx,
      d.s === "ing" ? "Conectando" : on ? "Conectado" : "Desconectado",
      x + 86,
      STRIP_Y + 63,
      15,
      "#fff",
      "left",
      500,
      106,
    );
  }
}

function drawClockWidget(ctx, x) {
  const z = ZONES[state.city];
  const d = new Date();
  const o = z[1] ? { timeZone: z[1] } : {};
  const f = (q) => new Intl.DateTimeFormat("es", { ...o, ...q }).format(d);
  drawDigits(
    ctx,
    f({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    x + 100,
    STRIP_Y + 52,
    46,
    "#fff",
    "center",
  );
  drawText(
    ctx,
    z[1] ? z[0] : f({ weekday: "short", day: "numeric", month: "short" }),
    x + 100,
    STRIP_Y + 75,
    16,
    "#fff",
    "center",
    600,
    176,
  );
  const q = (d.getSeconds() + d.getMilliseconds() / 1e3) / 60;
  ctx.fillStyle = "rgba(255,255,255,.25)";
  fillRoundRect(ctx, x + 24, STRIP_Y + 85, 152, 4, 2);
  ctx.fillStyle = "#fff";
  fillRoundRect(ctx, x + 24, STRIP_Y + 85, max(4, 152 * q), 4, 2);
}

function drawMacWidget(ctx, x) {
  if (macView < 2) {
    state.mview = macView;
    return scaled(drawSystem, 1)(ctx, x);
  }
  const bat = macView === 3;
  const v = bat ? system.bat / 100 : system.mem / system.tot;
  drawRing(
    ctx,
    x + 46,
    STRIP_Y + 48,
    30,
    v,
    bat && v <= 0.2 && !system.ac ? "#ff6b61" : colorCss(stripAccent()),
    7,
  );
  drawDigits(ctx, round(v * 100) + "%", x + 46, STRIP_Y + 54, 17, "#fff", "center");
  drawText(ctx, bat ? "Batería" : "Memoria", x + 92, STRIP_Y + 42, 18, "#fff", "left", 700, 100);
  drawText(
    ctx,
    bat ? (system.ac ? "Con cable" : "Sin cable") : system.mem.toFixed(1).replace(".", ",") + " GB",
    x + 92,
    STRIP_Y + 65,
    16,
    "#fff",
    "left",
    500,
    100,
  );
}

function drawWeatherWidget(ctx, x) {
  if (!settings.city && locationDenied) {
    return drawEmpty(ctx, x, "dark", "Sin ubicación", "Permítela en Privacidad y seguridad");
  }
  if (!forecast || forecast.e) {
    return drawEmpty(
      ctx,
      x,
      "dark",
      forecast?.e || (settings.useLocation || settings.city ? "Buscando" : "Clima apagado"),
      settings.city || (settings.useLocation ? "Permite tu ubicación" : "Actívalo en los ajustes"),
    );
  }
  const h = new Date(Date.now() + state.hour * 36e5).getHours();
  drawText(
    ctx,
    (state.day ? "Mañana, " : "") + (state.hour || state.day ? h + " h" : "Ahora"),
    x + 108,
    STRIP_Y + 18,
    13,
    "#fff",
    "left",
    600,
    88,
  );
  drawWeather(ctx, x);
}

/* the left part of the wide widget is clear on its own: it is shown scaled */
const scaled = (f, k) => (ctx, x) => {
  ctx.translate(x, STRIP_Y + 50);
  ctx.scale(k, k);
  ctx.translate(0, -STRIP_Y - 50);
  f(ctx, 0);
};

const DRAWINGS = {
  [WIDGET.BRIGHTNESS]: (ctx, x) => (ctx.translate(x, 0), drawBrightness(ctx)),
  [WIDGET.OUTPUT]: (ctx, x) => (ctx.translate(x - 200, 0), drawOutput(ctx)),
  [WIDGET.NOW_PLAYING]: drawNowPlayingWidget,
  [WIDGET.MIC]: drawMicWidget,
  [WIDGET.BLUETOOTH]: drawBluetoothWidget,
  [WIDGET.CLOCK]: drawClockWidget,
  [WIDGET.MAC]: drawMacWidget,
  [WIDGET.WEATHER]: drawWeatherWidget,
  [WIDGET.CLAUDE]: drawClaude,
  [WIDGET.SAVINGS]: (ctx, x) =>
    savings
      ? scaled(drawSavings, 0.82)(ctx, x)
      : drawEmpty(ctx, x, "save", "Sin datos", "Agrega tu ahorro.json"),
};

function paintWidget(ctx, w, x) {
  ctx.save();
  if (w === WIDGET.MONITO) {
    drawMonito(ctx, x, 200);
  } else {
    DRAWINGS[w]?.(ctx, x);
  }
  ctx.restore();
}

/* each section has its own pagination: the same eleven dots, and the full one is its widget */
function drawDots(ctx, i) {
  const step = 10;
  const x = i * 200 + 100 - ((WIDGETS.length - 1) * step) / 2;
  const w = sections()[i];
  WIDGETS.forEach(([id], j) => {
    const s = id === w;
    ctx.fillStyle = s ? "#fff" : "rgba(255,255,255,.45)";
    fillRoundRect(ctx, x + j * step - (s ? 5.5 : 2), STRIP_Y + 94.5, s ? 11 : 4, 4, 2);
  });
}

export function drawSections(ctx, count = 4) {
  const f = floor(position);
  const q = position - f;
  const p0 = wrapPage(f);
  const p1 = wrapPage(f + 1);
  for (let i = 0; i < count; i++) {
    const x = i * 200;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, STRIP_Y, 200, 100);
    ctx.clip();
    const s = sections(p0)[i];
    const c = transitions[i];
    const e = c ? ease(min(1, max(0, (time - c.t) / 0.2))) : 1;
    if (q > 0.0005) {
      /* when changing page only what differs moves */
      const s1 = sections(p1)[i];
      paintWidget(ctx, s, s === s1 ? x : x - q * 200);
      if (s !== s1) {
        paintWidget(ctx, s1, x + 200 - q * 200);
      }
    } else if (e < 1 && motion) {
      ctx.save();
      ctx.translate(0, -100 * e * c.s);
      paintWidget(ctx, c.de, x);
      ctx.restore();
      ctx.translate(0, 100 * (1 - e) * c.s);
      paintWidget(ctx, s, x);
    } else {
      paintWidget(ctx, s, x);
    }
    ctx.restore();
    drawDots(ctx, i);
    if (i) {
      ctx.fillStyle = "rgba(255,255,255,.16)";
      ctx.fillRect(x - 0.5, STRIP_Y + 18, 1, 64);
    }
  }
}
