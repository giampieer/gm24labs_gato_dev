import fs from "node:fs";

import { DATA, dataPath, settings, describeError, log } from "../config.js";
import { STRIP_Y, drawDigits, setFont, drawText } from "../drawing/canvas.js";
import { motion, time } from "../state.js";
import { abs, max, min, ease } from "../util.js";

/* savings amounts: an optional file each person keeps in their data folder. Reads ahorro.json or, if
   there is none, wallet.js */
function readSavings() {
  for (const f of [DATA.SAVINGS, DATA.WALLET]) {
    try {
      const t = fs.readFileSync(dataPath(f), "utf8");
      const o = JSON.parse(
        f.endsWith(".json")
          ? t
          : t
              .slice(t.indexOf("window.WALLET=") + 14)
              .replace(/;\s*$/, "")
              .replace(/([{,]\s*)(\w+):/g, '$1"$2":'),
      );
      if (o.total?.length && o.mes?.length === o.total.length)
        return { symbol: o.simbolo, total: o.total, month: o.mes };
      log("savings: total or mes missing in", f);
    } catch (e) {
      if (e.code !== "ENOENT") {
        log("ERROR savings", describeError(e));
      }
    }
  }
  return null;
}

export const savings = readSavings();
const amounts = savings || { symbol: "", total: Array(12).fill(0), month: Array(12).fill(0) };
const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export function visibleSeries() {
  return savingsView.yr ? amounts.month : amounts.total;
}

export const savingsView = { i: amounts.total.length - 1, yr: false, a: 0, t: -9 };

function selectedAmount() {
  return visibleSeries()[savingsView.i];
}

function animatedAmount() {
  return (
    savingsView.a +
    (selectedAmount() - savingsView.a) * (motion ? ease(min(1, max(0, (time - savingsView.t) / 0.6))) : 1)
  );
}

export function changeView(fn) {
  const v = animatedAmount();
  fn();
  savingsView.a = v;
  savingsView.t = time;
}

function formatAmount(v, d = 2) {
  return settings.wHide
    ? amounts.symbol + " ••••••"
    : (v < 0 ? "-" : "") +
        amounts.symbol +
        " " +
        abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function drawSavings(ctx, x0) {
  const L = visibleSeries();
  const v = animatedAmount();
  const isLast = savingsView.i === L.length - 1;
  const c = amounts.month[savingsView.i];
  drawText(
    ctx,
    savingsView.yr
      ? "Cambio en " + MONTHS[savingsView.i]
      : isLast
        ? "Ahorro total"
        : "Ahorro a fin de " + MONTHS[savingsView.i],
    x0 + 16,
    STRIP_Y + 27,
    17,
    "#fff",
    "left",
    600,
    226,
  );
  let z = 30;
  setFont(ctx, z, 700);
  const t = formatAmount(v);
  const an = ctx.measureText(t).width;
  if (an > 222) {
    z *= 222 / an;
  }
  drawDigits(ctx, t, x0 + 16, STRIP_Y + 60, z, v < 0 && !settings.wHide ? "#ff9c94" : "#fff");
  drawText(
    ctx,
    savingsView.yr
      ? "Total: " + formatAmount(amounts.total[savingsView.i], 0)
      : (isLast ? "Este mes: " : "Ese mes: ") + (c > 0 && !settings.wHide ? "+" : "") + formatAmount(c, 0),
    x0 + 16,
    STRIP_Y + 84,
    16,
    c < 0 && !savingsView.yr && !settings.wHide ? "#ff9c94" : "#fff",
    "left",
    500,
    150,
  );
}
