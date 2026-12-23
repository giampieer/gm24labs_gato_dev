import { sendToHelper } from "../helper.js";
import { settings, log } from "../config.js";
import { STRIP_Y, fillRoundRect, drawText } from "../drawing/canvas.js";
import { state, motion, time } from "../state.js";
import { TAU, max, min, round, sin } from "../util.js";

export function onLocation(o) {
  locationDenied = !o.ok;
  log("location", o.ok ? "ready" : "no access " + (o.m || ""));
  if (o.ok) {
    location = { la: o.la, lo: o.lo };
    lastLocation = Date.now();
    refreshWeather();
  }
}

export let locationDenied = false;
export let forecast = null;
let lastWeather = 0;
let location = null;
let lastLocation = 0;

export async function refreshWeather() {
  if (!settings.city) {
    if (!settings.useLocation) return;
    if (!location || Date.now() - lastLocation > 36e5) {
      if (Date.now() - lastLocation > 2e4) {
        lastLocation = Date.now();
        sendToHelper({ c: "location" });
      }
      if (!location) return;
    }
  }
  if (Date.now() - lastWeather < 5 * 6e4) return;
  lastWeather = Date.now();
  try {
    const j = async (u) => (await fetch(u, { signal: AbortSignal.timeout(8000) })).json();
    const g = !settings.city
      ? { name: "Tu ubicación", latitude: location.la, longitude: location.lo }
      : (
          await j(
            "https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=" +
              encodeURIComponent(settings.city),
          )
        ).results?.[0];
    if (!g) {
      forecast = { e: "No encuentro " + settings.city };
      return;
    }
    const r = await j(
      `https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&forecast_days=3&timezone=auto&timeformat=unixtime`,
    );
    forecast = {
      n: g.name,
      t: r.hourly.time,
      v: r.hourly.temperature_2m,
      c: r.hourly.weather_code,
      o: r.utc_offset_seconds,
      a: r.current,
    };
  } catch {
    forecast = forecast || { e: "Sin conexión" };
    lastWeather = Date.now() - 4 * 6e4;
  }
}

export function drawWeather(ctx, x0) {
  const i0 =
    max(
      0,
      forecast.t.findLastIndex((t) => t * 1e3 <= Date.now()),
    ) +
    state.day * 24;
  const h = state.hour;
  const ix = [0, 1, 2, 3, 4, 5].map((i) => min(forecast.t.length - 1, max(0, i0 + i)));
  const current = !state.day && forecast.a;
  const tm = ix.map((i, n) => (n || !current ? forecast.v[i] : current.temperature_2m));
  const k = current && !h ? current.weather_code : forecast.c[ix[h]];
  const kind = k <= 1 ? 0 : k < 51 ? 1 : 2;
  const cx = x0 + 54;
  const cy = STRIP_Y + 46;
  if (kind < 2) {
    ctx.save();
    ctx.translate(cx + (kind ? 12 : 0), cy - (kind ? 9 : 0));
    ctx.rotate(time * 0.4);
    ctx.fillStyle = ctx.strokeStyle = "#ffd34d";
    ctx.beginPath();
    ctx.arc(0, 0, kind ? 13 : 17, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      const r = kind ? 19 : 24;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(r + 7 + 2 * sin(time * 3 + i), 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (kind) {
    const dx = 4 * motion * sin(time * 1.1);
    ctx.fillStyle = "#fff";
    [
      [-14, 6, 13],
      [4, 0, 17],
      [20, 8, 12],
    ].forEach(([a, b, r]) => {
      ctx.beginPath();
      ctx.arc(cx + a + dx, cy + b, r, 0, TAU);
      ctx.fill();
    });
    fillRoundRect(ctx, cx - 26 + dx, cy + 6, 58, 14, 7);
    if (kind === 2) {
      for (let i = 0; i < 5; i++) {
        const q = (time * 1.3 + i * 0.37) % 1;
        ctx.strokeStyle = `rgba(150,210,255,${1 - q})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx - 20 + i * 11, cy + 24 + q * 20);
        ctx.lineTo(cx - 23 + i * 11, cy + 32 + q * 20);
        ctx.stroke();
      }
    }
  }
  drawText(ctx, round(tm[h]) + "°", x0 + 108, STRIP_Y + 57, 44, "#fff", "left", 700);
  drawText(
    ctx,
    k >= 95
      ? "Tormenta"
      : k >= 71 && k <= 77
        ? "Nieve"
        : ["Despejado", k >= 45 ? "Niebla" : "Nubes", "Lluvia"][kind],
    x0 + 108,
    STRIP_Y + 82,
    16,
    "#fff",
    "left",
    500,
  );
}

export function setForecast(value) {
  forecast = value;
}

export function setLastWeather(value) {
  lastWeather = value;
}

export function setLastLocation(value) {
  lastLocation = value;
}
