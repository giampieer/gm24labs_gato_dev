import fs from "node:fs";
import path from "node:path";

import { HOME, PROFILE, describeError, log } from "./config.js";

function argument(n) {
  return process.argv[process.argv.indexOf(n) + 1];
}

export let socket;
export let uuid;
export const visibleActions = new Map();

export function sendEvent(o) {
  return socket?.readyState === 1 && socket.send(JSON.stringify(o));
}

export function goToPage(p, c) {
  const d = visibleActions.get(c)?.d;
  if (d) {
    sendEvent({
      event: "switchToProfile",
      context: uuid,
      device: d,
      payload: { profile: "profiles/" + PROFILE, page: p },
    });
  }
}

/* Stream Deck does not install the new profile on update: if missing, it is requested once at startup,
   whatever profile is showing */
const requestedProfiles = new Set();

export function requestProfile(d) {
  if (requestedProfiles.has(d)) return;
  requestedProfiles.add(d);
  const R = HOME + "/Library/Application Support/com.elgato.StreamDeck/ProfilesV3";
  try {
    for (const x of fs.readdirSync(R)) {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(R, x, "manifest.json"), "utf8"));
        if (m.PreconfiguredName === "profiles/" + PROFILE && m.Device?.UUID === d) return;
      } catch {}
    }
  } catch {}
  log("requesting profile", PROFILE);
  setTimeout(
    () =>
      sendEvent({
        event: "switchToProfile",
        context: uuid,
        device: d,
        payload: { profile: "profiles/" + PROFILE, page: 0 },
      }),
    2500,
  );
}

export function connectToStreamDeck(emit) {
  uuid = argument("-pluginUUID");
  socket = new WebSocket("ws://127.0.0.1:" + argument("-port"));
  socket.onopen = () => {
    sendEvent({ event: argument("-registerEvent"), uuid });
    log("connected to Stream Deck");
  };
  socket.onmessage = (e) => {
    try {
      emit(JSON.parse(e.data));
    } catch (x) {
      log("ERROR event", describeError(x));
    }
  };
  socket.onclose = () => process.exit(0);
}
