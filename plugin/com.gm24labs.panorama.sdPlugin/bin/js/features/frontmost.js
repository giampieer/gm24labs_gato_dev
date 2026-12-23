import { WIDGET } from "../catalog.js";
import { runAppleScript } from "../helper.js";
import { sourceOf } from "./audio.js";
import { onChatFrontAppChanged } from "./chat.js";
import { videoOf } from "./media.js";
import { onFrontAppChanged } from "./monito.js";
import { sections } from "./widgets.js";

/* The front app comes from the helper; here its tab address and the video playing in it are added. */
let app = null;
let url = "";
let reading = false;

function publish() {
  const web = ["nav", "saf"].includes(sourceOf(app.b)?.[2]);
  onFrontAppChanged({ ...app, url: web ? url : "", v: videoOf(app.b) });
}

async function readUrl() {
  const m = sourceOf(app.b);
  if (reading || !m || !["nav", "saf"].includes(m[2])) return;
  reading = true;
  const b = app.b;
  const r = await runAppleScript(
    m[2] === "saf"
      ? 'tell application id "com.apple.Safari" to return URL of current tab of front window'
      : `tell application id "${m[1]}" to return URL of active tab of front window`,
    true,
  );
  reading = false;
  if (app.b === b) {
    url = r.ok ? r.r : "";
    publish();
  }
}

export function onFrontApp(o) {
  /* after switching app or tab, the previous address is no longer valid */
  if (o.b !== app?.b || o.ti !== app?.ti) {
    url = o.b === app?.b ? url : "";
  }
  app = o;
  onChatFrontAppChanged(o.b);
  publish();
  if (sections().includes(WIDGET.MONITO)) readUrl();
}

export function startFrontmost() {
  let n = 0;
  setInterval(() => {
    if (!app || !sections().includes(WIDGET.MONITO)) return;
    publish();
    if (n++ % 6 === 0) readUrl();
  }, 250);
}
