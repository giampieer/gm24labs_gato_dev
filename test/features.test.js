// Pieces with a simulated helper: what is playing, sections, terminal, pace and chat.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import "./setup.js";

const MODULES = "../plugin/com.gm24labs.panorama.sdPlugin/bin/js/";
const load = (m) => import(MODULES + m);
const BRAVE = "com.brave.Browser";

await load("main.js");
const { ui } = await load("state.js");
const { activity } = await load("frames.js");
const { settings } = await load("config.js");
const { composeMedia, webInfo } = await load("features/media.js");
const { parseSessions } = await load("features/terminal.js");
const { chat, loadChat, seenChats, countMessage } = await load("features/chat.js");
const { createThrottle } = await load("throttle.js");
const { BUDGET, packetsPerSecond, allocate } = await load("budget.js");
const { WIDGETS, cycleWidget, setWidget, sections } = await load("features/widgets.js");
const { onFrontAppChanged, noButtonsMessage } = await load("features/monito.js");
const { macState } = await load("helper.js");

const empty = { playingApps: [], nowPlaying: null, audibleTabs: {}, tabs: {}, musicPlayers: {} };
const tabs = {
  [BRAVE]: [
    ["(3) Mi video - YouTube", "https://www.youtube.com/watch?v=abcdef12345"],
    ["Netflix", "https://www.netflix.com/watch/1"],
  ],
};

beforeEach(() => {
  settings.widgetsByPage[0] = ["brillo", "salida", "claude", "monito"];
});

test("with YouTube paused and Netflix playing, only Netflix shows", () => {
  const l = composeMedia({
    ...empty,
    playingApps: [BRAVE + ".helper"],
    nowPlaying: { b: BRAVE, t: "Netflix", s: "", d: 100, pos: 5, play: true },
    tabs,
  });
  assert.deepEqual(
    l.map((m) => [m.t, m.s, m.cov]),
    [["Netflix", "netflix.com", ""]],
  );
});

test("two tabs and one app playing give three entries, each with its cover", () => {
  const l = composeMedia({
    ...empty,
    playingApps: [BRAVE, "com.spotify.client"],
    nowPlaying: { b: BRAVE, t: "Netflix", s: "", d: 0, pos: 0, play: true },
    audibleTabs: { [BRAVE]: ["Netflix", "(3) Mi video - YouTube"] },
    tabs,
    musicPlayers: {
      "com.spotify.client": { t: "Canción", s: "Grupo", d: 9, pos: 1, play: true, cov: "https://x/y" },
    },
  });
  assert.deepEqual(
    l.map((m) => m.t),
    ["Netflix", "Mi video", "Canción"],
  );
  assert.equal(l[1].cov, "https://i.ytimg.com/vi/abcdef12345/hqdefault.jpg");
});

test("with nothing playing the last item stays, paused", () => {
  const l = composeMedia({
    ...empty,
    nowPlaying: { b: BRAVE, t: "Mi video", s: "Canal", d: 9, pos: 1 },
    tabs,
  });
  assert.equal(l.length, 1);
  assert.equal(l[0].play, false);
});

test("the thumbnail only comes from real YouTube addresses", () => {
  assert.equal(webInfo("https://youtube.com.malo.net/watch?v=abcdef12345").cov, "");
  assert.equal(webInfo("no es una dirección").s, "");
});

test("parses the iTerm sessions and marks the front one", () => {
  const l = parseSessions(
    JSON.stringify({
      front: "B-2",
      l: [
        ["A-1", 1, "servidor (node)", "GET /\n\n\n"],
        ["B-2", 2, null, "hola"],
      ],
    }),
  );
  assert.deepEqual(l, [
    { id: "A-1", v: 1, n: "servidor", act: false, l: ["GET /"] },
    { id: "B-2", v: 2, n: "Terminal", act: true, l: ["hola"] },
  ]);
});

test("the pressed key is the one that runs at 60", () => {
  ui.press["f:apps"] = 1;
  assert.deepEqual(activity().keys, [1]);
  assert.equal(allocate(activity()).keys[1], 1);
  delete ui.press["f:apps"];
});

test("only counts messages from the chosen chat", () => {
  settings.chat = { n: "Ana", tel: "" };
  loadChat();
  countMessage("/Applications/WhatsApp.app", ["ana"]);
  countMessage("/Applications/WhatsApp.app", ["Luis"]);
  countMessage("/Applications/Slack.app", ["Ana"]);
  assert.equal(chat.unread, 1);
  assert.deepEqual([...seenChats], ["ana", "Luis"]);
});

test("a repeated widget takes only its section and leaves the others alone", () => {
  setWidget(2, "clima");
  setWidget(3, "clima");
  assert.deepEqual(sections(), ["brillo", "salida", "clima", "clima"]);
  cycleWidget(3, 1);
  assert.deepEqual(sections().slice(0, 3), ["brillo", "salida", "clima"]);
  assert.notEqual(sections()[3], "clima");
  assert.equal(new Set(WIDGETS.map((w) => w[0])).size, WIDGETS.length);
});

test("the throttle drops at once if the app is slow and recovers in seconds", () => {
  const r = createThrottle();
  assert.equal(r.factor, 1);
  assert.ok(r.record(2000));
  assert.ok(r.factor < 1);
  for (let i = 0; i < 20; i++) r.record(1000);
  assert.ok(r.factor >= 0.25);
  for (let i = 0; i < 60; i++) r.record(10);
  assert.equal(r.factor, 1);
});

test("what is sent always fits through the device cable", () => {
  for (const mode of ["idle", "folder", "page", "terminal"]) {
    for (const sections of [[], [2], [0, 1, 2, 3]]) {
      for (const keys of [[], [5], [0, 1, 2, 3, 4, 5, 6, 7]]) {
        assert.ok(packetsPerSecond(allocate({ mode, sections, keys })) <= BUDGET);
      }
    }
  }
});

test("the section or key in use runs at 60 and the idle strip at 30", () => {
  assert.deepEqual(allocate().sections, [2, 2, 2, 2]);
  assert.equal(allocate({ sections: [1] }).sections[1], 1);
  assert.equal(allocate({ keys: [6] }).keys[6], 1);
  assert.ok(allocate({ sections: [1], limit: 15 }).sections.every((d) => d === 4));
});

test("an app without actions is called out by name", () => {
  onFrontAppChanged({
    n: "Calculadora",
    b: "com.apple.calculator",
    p: "",
    url: "",
    ti: "",
    v: null,
    menu: [],
  });
  macState.ax = true;
  assert.deepEqual(noButtonsMessage(), ["No soporta la app", "Calculadora"]);
  macState.ax = false;
  assert.deepEqual(noButtonsMessage(), ["Falta permiso", "Accesibilidad"]);
});

test("leaving a folder with several pages, no key leaves traces", async () => {
  const { createCanvas } = await import(MODULES + "../../node_modules/@napi-rs/canvas/index.js");
  const { setTime, time } = await load("state.js");
  const { openFolder, visibleKeys } = await load("features/folders.js");
  const { drawKey } = await load("views/keys.js");
  const { wallpapers } = await load("drawing/background.js");
  const canvas = createCanvas(900, 700);
  const ctx = canvas.getContext("2d");
  if (!wallpapers.length) wallpapers.push({ i: canvas, a: [255, 90, 40], need: 0, n: "test", fr: [] });
  openFolder(0, "claude", 1);
  assert.equal(visibleKeys()[7], "more");
  openFolder(0, "root", 0);
  const start = time;
  for (const step of [0, 0.05, 0.1, 0.2, 0.4]) {
    setTime(start + step);
    for (let i = 0; i < 8; i++) drawKey(ctx, i);
    assert.equal(ctx.globalAlpha, 1);
  }
  ui.flip = null;
});
