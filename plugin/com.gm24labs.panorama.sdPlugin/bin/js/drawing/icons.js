import { Path2D } from "@napi-rs/canvas";

const STROKES = {
  apple:
    "M16.500 12.500c0-2 1.500-3 2.500-3.600C17.800 7.200 16 7 15 7c-1.400 0-2.200 .8-3 .8S10 7 8.800 7C6.500 7 4.500 9 4.500 12.300 4.500 16 7 20.500 9 20.500c1.100 0 1.600-.7 3-.7s1.800 .7 3 .7c1.700 0 3.200-2.700 4-4.600-1.500-.6-2.500-1.800-2.500-3.400M12.500 5.500c0-2 1.300-3.300 3-3.500 0 2-1.200 3.400-3 3.500z",
  term: "M5 7l5 5-5 5M12.500 17h7",
  hand: "M8 12V6a1.500 1.500 0 013 0v5M11 11V4.500a1.500 1.500 0 013 0V11M14 11V6a1.500 1.500 0 013 0v8a6 6 0 01-11 3.500L3.500 14a1.500 1.500 0 012.500-1.500L8 14.500V12",
  split: "M4 5h16v14H4zM12 5v14",
  chat: "M4 5h16v11H11l-5 4v-4H4z",
  next: "M6 5l9 7-9 7zM18 5v14",
  cal: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  bug: "M8 9a4 4 0 018 0v6a4 4 0 01-8 0zM4 8l4 2M20 8l-4 2M4 13h4M20 13h-4M5 19l3-2M19 19l-3-2M9 5L8 3M15 5l1-2",
  mobile: "M7 3h10v18H7zM11 18h2",
  bell: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4",
  tel: "M6 3h3l2 5-2.500 1.500a11 11 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z",
  wallpaper: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.500 8.500h.01",
  video: "M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500zM7.500 9.500v5l4-2.500z",
  save: "M12 4c4.500 0 7 1.300 7 3s-2.500 3-7 3-7-1.300-7-3 2.500-3 7-3M5 7v5c0 1.700 2.500 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 2.500 3 7 3s7-1.300 7-3v-5",
  out: "M4 9v6h4l5 4V5L8 9zM16 9c2 2 2 4 0 6M18.500 6c4 4 4 8 0 12",
  back: "M10 6l-6 6 6 6M4 12h16",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  add: "M12 5v14M5 12h14",
  cont: "M4 12a8 8 0 108-8H5M9 .8L5 4l4 3.500",
  ok: "M4 13l5 5L20 6",
  stop: "M6 6h12v12H6z",
  plan: "M5 6h2M5 12h2M5 18h2M11 6h8M11 12h8M11 18h5",
  review: "M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13M15.500 15.500L21 21M8 10.500l2 2 3-4",
  commit: "M12 8a4 4 0 100 8 4 4 0 000-8M2 12h6M16 12h6",
  compact: "M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16",
  mic: "M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3",
  rec: "M12 3a9 9 0 100 18 9 9 0 000-18",
  shot: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4",
  area: "M4 7V4h3M10 4h4M17 4h3v3M20 10v4M20 17v3h-3M14 20h-4M7 20H4v-3M4 14v-4M12 9v6M9 12h6",
  spot: "M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13M15.500 15.500L21 21",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 018 0v3",
  mission: "M3 5h8v6H3zM13 5h8v8h-8zM3 13h8v6H3zM13 15h8v4h-8z",
  desk: "M3 5h18v11H3zM9 20h6M12 16v4",
  emoji: "M12 3a9 9 0 100 18 9 9 0 000-18M9 9.500v.500M15 9.500v.500M8 14c1.500 3 6.500 3 8 0",
  clip: "M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8M8 16h5",
  dark: "M20 14A8.500 8.500 0 0110 4a8.500 8.500 0 1010 10z",
  quit: "M12 3a9 9 0 100 18 9 9 0 000-18M9 9l6 6M15 9l-6 6",
  hist: "M12 4a8 8 0 11-8 8M4 5v5h5M12 8v5l3 2",
  undo: "M8 5L3 10l5 5M3 10h11a5.500 5.500 0 010 11h-3",
  model: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9",
  tests: "M9 3h6M10 3v6L4.500 19a1.500 1.500 0 001.500 2h12a1.500 1.500 0 001.500-2L14 9V3M7.500 15h9",
  pr: "M6 4a2 2 0 100 4 2 2 0 000-4M6 8v12M18 16a2 2 0 100 4 2 2 0 000-4M18 16V9a3 3 0 00-3-3h-4M13 3.500L10.500 6 13 8.500",
  mouse: "M12 3a6 6 0 00-6 6v6a6 6 0 0012 0V9a6 6 0 00-6-6M12 7v4",
  watch: "M7 7h10v10H7zM9 7l.5-4h5L15 7M9 17l.5 4h5l.5-4M12 10v2.500h2",
  phone: "M7 2.500h10v19H7zM11 18.500h2",
  tablet: "M4.500 3h15v18h-15zM11 18h2",
  speaker: "M6 3h12v18H6zM12 11a3.500 3.500 0 100 7 3.500 3.500 0 000-7M12 6.500h.01",
  tv: "M3 5h18v11H3zM8 20h8",
  game: "M7 7h10a5 5 0 014.500 7l-1 3c-1 2.500-3 2-4 0l-1-2h-7l-1 2c-1 2-3 2.500-4 0l-1-3A5 5 0 017 7M8 9.500v3M6.500 11h3M16 11h.01",
  pen: "M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3",
  laptop: "M5 5h14v10H5zM2.500 19h19",
  printer: "M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z",
  car: "M4 12l2-5h12l2 5v5H4zM7 17v2M17 17v2M7 13.500h.01M17 13.500h.01",
  health: "M3 12h4l2-5 4 10 2-5h6",
  gen: "M7 7l10 10-5 4V3l5 4L7 17",
  kb: "M2.500 6h19v12h-19zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10",
  pad: "M4 5h16v14H4zM4 14.500h16",
  pods: "M6 4a3 3 0 013 3v13H7v-9a3.500 3.500 0 01-1-7M18 4a3 3 0 00-3 3v13h2v-9a3.500 3.500 0 001-7",
  maxs: "M5 13a7 7 0 0114 0M4 13h4v7H4zM16 13h4v7h-4z",
};
const readyPaths = {};

function iconPath(n) {
  return readyPaths[n] || (readyPaths[n] = new Path2D(STROKES[n]));
}

export function drawIcon(ctx, n, cx, cy, s, c = "#fff", draw = 1, lw = 1.9) {
  ctx.save();
  ctx.translate(cx - s / 2, cy - s / 2);
  ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = c;
  ctx.lineWidth = lw;
  ctx.lineCap = ctx.lineJoin = "round";
  if (draw < 1) {
    ctx.setLineDash([64 * draw, 200]);
  }
  ctx.stroke(iconPath(n));
  ctx.restore();
}

/* app images ready to draw: path -> canvas. features/apps.js fills it */
export const appIcons = {};
