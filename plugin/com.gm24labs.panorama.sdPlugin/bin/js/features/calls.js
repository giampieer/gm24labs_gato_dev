import { runAppleScript, macState } from "../helper.js";
import { log } from "../config.js";
import { drawIcon } from "../drawing/icons.js";
import {
  WIDTH,
  STRIP_Y,
  CALL_RED,
  drawAppIcon,
  drawGlassPanel,
  drawText,
  drawMarquee,
} from "../drawing/canvas.js";
import { motion, time } from "../state.js";
import { loadIcon } from "./apps.js";
import { sourceOf } from "./audio.js";
import { onNotification } from "./notifications.js";
import { TAU, floor, hoursMinutesSeconds, max, min, minutesSeconds, sin, ease } from "../util.js";

const CALL_APPS = [
  [/teams/i, "Teams", "/Applications/Microsoft Teams.app", 3],
  [/whatsapp/i, "WhatsApp", "/Applications/WhatsApp.app", 12],
  [/telegram/i, "Telegram", "/Applications/Telegram.localized/Telegram.app", 12],
  [/facetime|telephonyutil|avconferenced|mobilephone/i, "Teléfono", "/System/Applications/Phone.app", 2],
  [/zoom/i, "Zoom", "/Applications/zoom.us.app", 3],
  [/slack/i, "Slack", "/Applications/Slack.app", 3],
  [/discord/i, "Discord", "/Applications/Discord.app", 3],
  [/spark$|webex/i, "Webex", "/Applications/Webex.app", 3],
  [/beeper/i, "Beeper", "/Applications/Beeper Desktop.app", 12],
];
const WEB_CALLS = [
  [/meet\.google\.com/, "Meet"],
  [/teams\.(microsoft|live)\.com/, "Teams web"],
  [/zoom\.us/, "Zoom web"],
  [/web\.whatsapp\.com/, "WhatsApp web"],
  [/discord\.com/, "Discord web"],
];
export let call = null;
let micApp = null;
let micEnd = 0;
let lastWebCheck = 0;

export function isCallVisible() {
  return !!call && call.visible;
}

/* desktop widgets also live in Notification Center: without answer and decline buttons it is not a call */
export function onCallMessage(o) {
  if (o.on && !o.app && !o.b) {
    if (o.x.length <= 5) {
      onNotification({ k: "", d: "", x: o.x.map((t) => ["", t]) });
    }
    return;
  }
  if (!o.on) {
    if (call?.e === "incoming") {
      if (micApp) {
        startCall(micApp);
      } else {
        call.endedAt ||= Date.now();
      }
    }
    return;
  }
  const j = o.x.join(" ");
  const a =
    CALL_APPS.find((q) => o.app && q[0].test(o.app)) ||
    CALL_APPS.find((q) => q[0].test(j)) ||
    (/iphone|m[oó]vil|facetime/i.test(j) ? CALL_APPS[3] : ["", "", "", 0]);
  const caller =
    o.x
      .map((s) =>
        s
          .replace(
            /(te )?est[aá] llamando.*|is calling.*|llamada entrante( de)?|incoming (video |audio )?call( from)?|videollamada( de)?|llamada de (voz|audio|video|grupo)|facetime( de)?( audio| video)?/gi,
            "",
          )
          .replace(/^[\s:,.|-]+|[\s:,.|-]+$/g, ""),
      )
      .find(
        (s) =>
          s.length > 1 &&
          s.length < 60 &&
          !/^(ahora|now|microsoft teams|teams|whatsapp|telegram|tel[eé]fono|phone|notificaci.*|notification.*|centro de.*|iphone|m[oó]vil|ventana.*)$/i.test(
            s,
          ),
      ) || "";
  if (call?.e !== "incoming") {
    call = { e: "incoming", t0: Date.now(), visible: true };
  }
  Object.assign(call, { n: caller, app: a[1], p: a[2], b: o.b, endedAt: 0 });
  loadIcon(a[2]);
  log("incoming call", a[1] || "no app");
}

function startCall(m) {
  if (call?.e === "active") {
    call.endedAt = 0;
    return;
  }
  call = { e: "active", t0: Date.now(), visible: true, n: call?.n || "", app: m.a, p: m.p };
  loadIcon(m.p);
  log("ongoing call", m.a);
}

export async function checkCalls() {
  const h = macState.micApps || [];
  let m = null;
  for (const b of h) {
    const a = CALL_APPS.find((q) => q[0].test(b));
    if (a) {
      m = { a: a[1], p: a[2], s: a[3] };
      break;
    }
  }
  if (!m) {
    const b = h.map(sourceOf).find((q) => q && (q[2] === "nav" || q[2] === "saf"));
    if (b) {
      if (micApp?.w === b[1]) {
        m = micApp;
      } else if (Date.now() - lastWebCheck > 4000) {
        lastWebCheck = Date.now();
        const r = await runAppleScript(
          b[2] === "saf"
            ? 'tell application id "com.apple.Safari" to return URL of tabs of windows as text'
            : `tell application id "${b[1]}"\nset r to ""\nrepeat with w in windows\nset AppleScript's text item delimiters to linefeed\nset r to r & linefeed & ((URL of tabs of w) as text)\nend repeat\nreturn r\nend tell`,
        );
        const q = WEB_CALLS.find((q) => q[0].test(r.r));
        if (q) {
          m = { a: q[1], p: b[0], s: 1, w: b[1] };
        }
      }
    }
  }
  if (m) {
    m.t = micApp?.a === m.a ? micApp.t : Date.now();
    micApp = m;
    micEnd = 0;
    if (
      call?.e === "active" ||
      (call?.e === "incoming" && call.endedAt) ||
      (!call && Date.now() - m.t > m.s * 1e3)
    ) {
      startCall(m);
    }
  } else {
    micApp = null;
    if (call?.e === "active") {
      micEnd ||= Date.now();
      if (Date.now() - micEnd > 1500) {
        call = null;
        micEnd = 0;
      }
    }
  }
  if (call?.e === "incoming" && call.endedAt && Date.now() - call.endedAt > 1500) {
    call = null;
  }
}

export function durationSince(t) {
  t = max(0, floor((Date.now() - t) / 1e3));
  return t >= 3600 ? hoursMinutesSeconds(t) : minutesSeconds(t);
}

/* incoming call: the whole touch strip, with the buttons as on iPhone (red on the left) */
export function drawIncomingCall(ctx) {
  const q = motion ? ease(min(1, (Date.now() - call.t0) / 450)) : 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, STRIP_Y, WIDTH, 100);
  ctx.clip();
  ctx.translate(0, -100 * (1 - q));
  drawGlassPanel(ctx, 4, STRIP_Y + 4, WIDTH - 8, 92, 30);
  const z = 1 + 0.035 * motion * sin(time * 4);
  drawAppIcon(ctx, call.p, call.n, 56, STRIP_Y + 50, 66 * z, "tel");
  drawMarquee(ctx, call.n || call.app || "Llamada entrante", 104, STRIP_Y + 47, 300, 29, 700);
  drawText(
    ctx,
    (call.n && call.app ? call.app + ", " : "") + "llamada entrante",
    104,
    STRIP_Y + 74,
    18,
    "rgba(255,255,255,.85)",
    "left",
    500,
    300,
  );
  const bt = (cx, c, t, gl, r, al) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(cx, STRIP_Y + 40, 28, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, STRIP_Y + 40);
    ctx.rotate(r + (al ? 0.13 * motion * sin(time * 18) * max(0, sin(time * 3)) : 0));
    drawIcon(ctx, gl, 0, 0, 31, "#fff", 1, 2.4);
    ctx.restore();
    drawText(ctx, t, cx, STRIP_Y + 88, 15, "#fff", "center", 600);
  };
  if (call.b) {
    bt(500, CALL_RED, "Rechazar", "tel", 2.36);
    bt(700, "#1fa849", "Contestar", "tel", 0, 1);
  } else {
    bt(500, "#5b6470", "Ocultar", "back", 0);
    bt(700, "#1fa849", "Abrir app", "tel", 0, 1);
  }
  ctx.restore();
}
