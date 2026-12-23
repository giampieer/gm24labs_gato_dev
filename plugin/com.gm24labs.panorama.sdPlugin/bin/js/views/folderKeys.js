import { settings } from "../config.js";
import { drawIcon, appIcons } from "../drawing/icons.js";
import { drawBadge, fillRoundRect, drawText } from "../drawing/canvas.js";
import { drawGlass } from "../drawing/glass.js";
import { motion, pulse, time } from "../state.js";
import { visibleApps, appStates, newAppCount } from "../features/apps.js";
import { ACCOUNT_COLORS, waitingAccount, drawAvatar, drawStar } from "../features/claude.js";
import { ANDROID_GREEN, drawAndroid, drawMobile, emulators } from "../features/emulators.js";
import { displays } from "../features/displays.js";
import { tabs } from "../features/terminal.js";
import { PI, TAU, abs, colorCss, cos, floor, max, mix, min, sin } from "../util.js";

/* Keys that open a folder. Each drawing may return another name for the key */
function folder(ctx, cx, cy, c, open) {
  ctx.fillStyle = colorCss(c, 0.55);
  ctx.beginPath();
  ctx.roundRect(cx - 50, cy - 40, 46, 22, 8);
  ctx.fill();
  fillRoundRect(ctx, cx - 50, cy - 31, 100, 68, 11);
  return () => {
    ctx.save();
    ctx.translate(cx, cy + 37);
    ctx.transform(1, 0, -0.09 * open, 1 - 0.16 * open, 0, 0);
    /* the lid is tinted glass: what comes out of the folder shows faintly behind it */
    drawGlass(ctx, (q) => q.roundRect(-50, -50, 100, 50, 11), [-50, -50, 100, 50], {
      tint: colorCss(mix(c, [0, 0, 0], 0.12), 0.74),
      edge: 5,
    });
    ctx.restore();
  };
}

function claudeFolder(x, { cx, cy, x0, y0, ph }) {
  const op = motion * (0.35 + 0.35 * sin(time * 1.3 + ph));
  const nd = waitingAccount();
  const al = nd >= 0;
  const c = al ? [255, 255, 255] : ACCOUNT_COLORS[settings.sel % 6];
  const fr = folder(x, cx, cy + 4, c, op + 0.3);
  drawStar(x, cx, cy - 12 - 6 * op, 27, "#fff");
  fr();
  drawStar(x, cx, cy + 21, 13, al ? "#c4502f" : "#fff");
  if (al) {
    x.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * pulse(4)})`;
    x.beginPath();
    x.arc(x0 + 18, y0 + 18, 6, 0, TAU);
    x.fill();
  }
  drawAvatar(x, al ? nd : settings.sel, cx + 50, cy - 37, 15);
  return al ? "Te necesita" : "Claude";
}

function appsFolder(x, { cx, cy }) {
  const n = visibleApps();
  const s = motion ? time * 0.45 : 0;
  const b = floor(s);
  const f = s - b;
  for (let j = 0; j < 9; j++) {
    const px = cx - 36 + (j % 3) * 36;
    const py = cy - 34 + floor(j / 3) * 34;
    const lo = ((j * 5) % 9) / 9;
    const q = min(1, max(0, (f - lo * 0.6) / 0.3));
    const a = n[(b * 4 + j * 2) % n.length];
    const c = n[((b + 1) * 4 + j * 2) % n.length];
    const z = abs(cos(q * PI));
    const im2 = appIcons[q < 0.5 ? a : c];
    if (im2) {
      x.drawImage(im2, px - 18 * z, py - 18, 36 * z, 36);
    }
  }
  const nn = newAppCount();
  if (nn && settings.apps !== "dock") {
    drawBadge(x, cx + 50, cy - 39, nn, time * 1.3);
  }
}

function myAppsFolder(x, { cx, cy, idle }) {
  const myApps = settings.myApps;
  myApps.forEach((a, j) => {
    const px = cx + [0, -27, 27][j];
    const py = cy + [-24, 22, 22][j] + idle * (j % 2 ? 1 : -1) * 0.6;
    if (appIcons[a]) {
      x.drawImage(appIcons[a], px - 27, py - 27, 54, 54);
    }
  });
  const n = myApps.filter((a) => appStates[a]?.s === "new").length;
  if (n) {
    drawBadge(x, cx + 50, cy - 39, n, time);
  }
}

function terminalFolder(x, { cx, cy, ph }) {
  const op = motion * (0.35 + 0.35 * sin(time * 1.3 + ph));
  const fr = folder(x, cx, cy + 4, [22, 138, 150], op + 0.3);
  drawIcon(x, "term", cx, cy - 13 - 8 * op, 40, "#fff", 1, 2.4);
  fr();
  drawIcon(x, "term", cx, cy + 22, 26, "#fff", 1, 2.8);
  const n = tabs.filter((q) => q.asks).length;
  if (n) {
    drawBadge(x, cx + 50, cy - 39, n, time);
  }
}

function displaysFolder(x, { cx, cy, ph }) {
  const op = motion * (0.35 + 0.35 * sin(time * 1.3 + ph));
  const fr = folder(x, cx, cy + 4, [112, 104, 226], op + 0.3);
  drawIcon(x, "desk", cx, cy - 13 - 8 * op, 40, "#fff", 1, 2.1);
  fr();
  drawIcon(x, "desk", cx, cy + 22, 26, "#fff", 1, 2.3);
  if (displays.length > 1) {
    drawBadge(x, cx + 50, cy - 39, displays.length, time);
  }
}

function emulatorsFolder(x, { cx, cy, ph }) {
  const op = motion * (0.35 + 0.35 * sin(time * 1.3 + ph));
  const on = emulators.filter((e) => e.on).length;
  const s = motion ? time * 0.5 : 0;
  const q = s % 1;
  const up = sin(min(1, q * 1.15) * PI);
  const fr = folder(x, cx, cy + 4, ANDROID_GREEN, op + 0.3);
  x.save();
  x.beginPath();
  x.rect(cx - 75, cy - 62, 150, 72);
  x.clip();
  drawMobile(
    x,
    cx,
    cy + 8 - (motion ? 26 * up : 18),
    36,
    58,
    floor(s) % 2 === 0,
    0,
    0.1 * motion * sin(time * 2),
  );
  x.restore();
  fr();
  drawAndroid(x, cx - 19, cy + 23, 24);
  drawIcon(x, "apple", cx + 19, cy + 20, 27, "#fff", 1, 2.2);
  if (on) {
    drawBadge(x, cx + 50, cy - 39, on, time);
  }
}

function shortcutsFolder(x, { cx, cy, ph }) {
  const op = motion * (0.35 + 0.35 * sin(time * 1.3 + ph));
  const fr = folder(x, cx, cy + 4, [104, 122, 140], op + 0.3);
  const r = ["mic", "shot", "rec", "spot"];
  const s = motion ? time * 0.55 : 0;
  const q = s % 1;
  const n = r[floor(s) % 4];
  drawIcon(x, n, cx, cy - 12 - 9 * sin(min(1, q * 1.2) * PI), 34, "#fff", 1, 2.3);
  fr();
  drawText(x, "⌘", cx, cy + 31, 28, "#fff", "center", 600);
}

const FOLDERS = {
  claude: claudeFolder,
  apps: appsFolder,
  fav: myAppsFolder,
  term: terminalFolder,
  displays: displaysFolder,
  emu: emulatorsFolder,
  shortcuts: shortcutsFolder,
};

export function drawFolderKey(x, key) {
  return FOLDERS[key.id](x, key);
}
