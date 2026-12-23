import { SHORTCUT_KEYS, CLAUDE_KEYS, KEYS_PER_PAGE } from "../catalog.js";
import { settings } from "../config.js";
import { ui, time } from "../state.js";
import { visibleApps } from "./apps.js";
import { emulators } from "./emulators.js";
import { displays } from "./displays.js";
import { tabs } from "./terminal.js";

/* Which key goes in each position. A key is "type:id": f folder, a app, c Claude, s shortcut, u account, t
   terminal, p display, e emulator and w chat */
const keys = (type, l) => (l.length ? l.map((q) => `${type}:${q.id}`) : [`${type}:none`]);

const LISTS = {
  claude: () => CLAUDE_KEYS.map((c) => "c:" + c[0]),
  accounts: () => [...settings.acc.map((_, i) => "u:" + i), "u:add"],
  apps: () => visibleApps().map((a) => "a:" + a),
  fav: () => settings.myApps.map((a) => "a:" + a),
  term: () => keys("t", tabs),
  displays: () => keys("p", displays),
  emu: () => keys("e", emulators),
  shortcuts: () => SHORTCUT_KEYS.map((a) => "s:" + a[0]),
};

export function visibleKeys(v = ui.view, sub = ui.sub) {
  if (v === "root")
    return ["f:claude", "f:apps", "f:shortcuts", "f:emu", "f:displays", "f:term", "w:chat", "f:fav"];
  const L = LISTS[v]();
  const p = L.slice(sub * KEYS_PER_PAGE, (sub + 1) * KEYS_PER_PAGE);
  while (p.length < KEYS_PER_PAGE) {
    p.push("");
  }
  return ["back", ...p, L.length > KEYS_PER_PAGE ? "more" : ""];
}

export function pageCount(v = ui.view) {
  return Math.ceil(LISTS[v]().length / KEYS_PER_PAGE);
}

export function openFolder(o, v, sub) {
  /* what is leaving is still drawn for a moment: remembers its folder and page */
  ui.flip = { t: time, o, old: visibleKeys(), view: ui.view, sub: ui.sub };
  ui.view = v;
  ui.sub = sub;
}
