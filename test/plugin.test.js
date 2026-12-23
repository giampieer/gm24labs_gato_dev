// Starts the whole plugin with a simulated Stream Deck app and macOS helper.
import assert from "node:assert/strict";
import net from "node:net";
import { before, beforeEach, test } from "node:test";

import { executed } from "./setup.js";

const MODULES = "../plugin/com.gm24labs.panorama.sdPlugin/bin/js/";
const sent = [];
const commands = [];
let streamDeck, helper, PAGES;

globalThis.WebSocket = class {
  readyState = 1;
  bufferedAmount = 0;
  constructor() {
    streamDeck = this;
    queueMicrotask(() => this.onopen());
  }
  send(text) {
    sent.push(JSON.parse(text));
  }
};

const waitFor = async (condition, what) => {
  const limit = Date.now() + 10_000;
  while (!condition()) {
    if (Date.now() > limit) assert.fail("never arrived: " + what);
    await new Promise((done) => setTimeout(done, 20));
  }
};
const emit = (event, payload = {}, rest = {}) =>
  streamDeck.onmessage({ data: JSON.stringify({ event, device: "DEVICE", payload, ...rest }) });
const dial = (event, column, payload = {}) => emit(event, { coordinates: { column, row: 0 }, ...payload });
const key = (i) => emit("keyDown", { coordinates: { column: i % 4, row: Math.floor(i / 4) } });
const notify = (message) => helper.write(JSON.stringify(message) + "\n");
const command = (c) => commands.find((o) => o.c === c);

const showPage = (p) => {
  for (let column = 0; column < 4; column++) {
    emit(
      "willAppear",
      { controller: "Encoder", coordinates: { column, row: 0 }, settings: { p } },
      { context: "dial" + column },
    );
    for (let row = 0; row < 2; row++)
      emit(
        "willAppear",
        { controller: "Keypad", coordinates: { column, row }, settings: { p } },
        { context: `key${column}${row}` },
      );
  }
};

before(async () => {
  process.argv.push("-port", "1", "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin");
  ({ PAGES } = await import(MODULES + "catalog.js"));
  const { startPlugin } = await import(MODULES + "main.js");
  startPlugin();
  const launched = () => executed.find(([, a]) => a?.some((x) => String(x).endsWith("Panorama.app")));
  await waitFor(launched, "opening the helper");
  helper = net.connect(launched()[1].at(-1));
  let rest = "";
  helper.on("data", (d) => {
    const lines = (rest + d).split("\n");
    rest = lines.pop();
    commands.push(...lines.map((l) => JSON.parse(l)));
  });
  await new Promise((done) => helper.once("connect", done));
  showPage("claude");
  await waitFor(() => sent.some((e) => e.event === "setFeedback"), "the first image");
});

beforeEach(() => {
  sent.length = commands.length = 0;
});

test("registers and draws every page", async () => {
  for (const { id } of PAGES) {
    sent.length = 0;
    showPage(id);
    await waitFor(() => {
      const contexts = new Set(sent.filter((e) => e.payload?.image || e.payload?.f).map((e) => e.context));
      return contexts.size === 12;
    }, "the 12 images of " + id);
  }
  const image = sent.find((e) => e.event === "setImage").payload.image;
  assert.match(image, /^data:image\/jpeg;base64,/);
});

test("dials 1 and 2 control brightness and volume", async () => {
  dial("dialRotate", 0, { ticks: 1 });
  dial("dialRotate", 1, { ticks: -2 });
  await waitFor(() => command("bri") && command("vol"), "the brightness and volume commands");
  assert.equal(command("bri").v, 0.73);
  assert.equal(command("vol").v, 0.6);
});

test("the Atajos key opens its folder and Micrófono mutes it", async () => {
  key(2);
  key(1);
  await waitFor(() => command("mic"), "the microphone command");
  assert.equal(command("mic").v, true);
  key(0);
});

test("an incoming call is answered with dial 4 and declined with dial 3", async () => {
  const call = { t: "call", on: true, app: "com.microsoft.teams2", x: ["Ana te está llamando"], b: true };
  const { call: none } = await import(MODULES + "features/calls.js");
  assert.equal(none, null);
  notify(call);
  const calls = await import(MODULES + "features/calls.js");
  await waitFor(() => calls.call?.e === "incoming", "the call");
  assert.equal(calls.call.n, "Ana");
  assert.equal(calls.call.app, "Teams");
  dial("dialUp", 3);
  await waitFor(() => command("answer"), "answering");
  assert.equal(command("answer").v, true);
  commands.length = 0;
  dial("dialUp", 2);
  await waitFor(() => command("answer"), "declining");
  assert.equal(command("answer").v, false);
  notify({ ...call, on: false });
  await waitFor(() => !calls.call, "the end of the call");
});

test("a notification opens with dial 3", async () => {
  const { hasNotification } = await import(MODULES + "features/notifications.js");
  notify({
    t: "notif",
    k: "n1",
    app: "Correo",
    d: "",
    x: [
      ["title", "Ana"],
      ["body", "Hola"],
    ],
  });
  await waitFor(hasNotification, "the notification");
  dial("dialUp", 2);
  await waitFor(() => command("notif"), "opening it");
  assert.equal(command("notif").k, "n1");
  assert.equal(hasNotification(), false);
});

test("settings apply and come back to the panel", async () => {
  emit("sendToPlugin", { set: { dim: 40, wHide: true, unknown: 1 } }, { context: "panel" });
  const reply = sent.find((e) => e.event === "sendToPropertyInspector");
  assert.equal(reply.payload.s.dim, 40);
  assert.equal(reply.payload.s.wHide, true);
  assert.equal("unknown" in reply.payload.s, false);
});

test("the Dar permiso button opens Accessibility and reveals the helper, only when missing", async () => {
  const { macState } = await import(MODULES + "helper.js");
  const { executed } = await import("./setup.js");
  const previous = macState.ax;
  const opened = () => executed.filter(([, a]) => /Privacy_Accessibility|^-R$/.test(a[0]));
  macState.ax = true;
  emit("sendToPlugin", { permission: true }, { context: "panel" });
  assert.equal(opened().length, 0);
  macState.ax = false;
  emit("sendToPlugin", { permission: true }, { context: "panel" });
  await waitFor(() => opened().length === 2, "both windows");
  assert.match(opened()[1][1][1], /Panorama\.app$/);
  macState.ax = previous;
});

test("a changed helper forgets the old Screen Recording permission, only once", async () => {
  const { forgetOldScreenPermission } = await import(MODULES + "helper.js");
  const resets = () => executed.filter(([, a]) => a?.[0] === "reset" && a[1] === "ScreenCapture");
  forgetOldScreenPermission("first build");
  assert.equal(resets().length, 1);
  forgetOldScreenPermission("first build");
  assert.equal(resets().length, 1);
  forgetOldScreenPermission("second build");
  assert.equal(resets().length, 2);
  assert.deepEqual(resets()[1][1], ["reset", "ScreenCapture", "com.gm24labs.panorama.ayudante"]);
});

test("the weather widget asks for the location on any page", async () => {
  const { settings } = await import(MODULES + "config.js");
  const { setLastLocation, setLastWeather } = await import(MODULES + "features/weather.js");
  const { sections, setWidget } = await import(MODULES + "features/widgets.js");
  const { currentPage } = await import(MODULES + "state.js");
  const { city, useLocation } = settings;
  const previous = sections()[2];
  assert.notEqual(PAGES[currentPage()].id, "clima");
  Object.assign(settings, { city: "", useLocation: true });
  setLastLocation(0);
  setLastWeather(0);
  commands.length = 0;
  setWidget(2, "clima");
  await waitFor(() => command("location"), "the location request");
  setWidget(2, previous);
  Object.assign(settings, { city, useLocation });
});

test("reads ahorro.json", async () => {
  const { visibleSeries } = await import(MODULES + "features/savings.js");
  assert.deepEqual(visibleSeries(), [100, 250, 1500]);
});

test("each dial controls only the widget above it, also inside a folder", async () => {
  const { WIDGETS, setWidget } = await import(MODULES + "features/widgets.js");
  assert.ok(WIDGETS.length > 4);
  setWidget(3, "brillo");
  key(1);
  commands.length = 0;
  dial("dialRotate", 3, { ticks: 1 });
  await waitFor(() => command("bri"), "brightness from dial 4");
  assert.equal(command("vol"), undefined);
  key(0);
});

test("an ongoing call takes a single section and can be dismissed", async () => {
  const { settings } = await import(MODULES + "config.js");
  const { currentPage } = await import(MODULES + "state.js");
  const { cycleWidget, sections } = await import(MODULES + "features/widgets.js");
  const calls = await import(MODULES + "features/calls.js");
  const saved = ["brillo", "salida", "clima", "mac"];
  const previous = settings.widgetsByPage[currentPage()];
  settings.widgetsByPage[currentPage()] = [...saved];
  const state = {
    t: "state",
    vol: 0.5,
    mute: false,
    mic: true,
    bri: 0.5,
    playingApps: [],
    openApps: [],
    ax: true,
  };
  notify({ ...state, micApps: ["com.microsoft.teams2"] });
  await waitFor(() => calls.call?.e === "active", "the ongoing call");
  assert.deepEqual(sections(), ["brillo", "salida", "clima", "monito"]);
  cycleWidget(3, 1);
  assert.deepEqual(sections(), saved);
  settings.widgetsByPage[currentPage()] = previous;
  notify({ ...state, micApps: [] });
  await waitFor(() => !calls.call, "the end of the call");
});

test("the dots of a section change only its widget and press nothing", async () => {
  const { sections } = await import(MODULES + "features/widgets.js");
  const previous = [...sections()];
  commands.length = 0;
  dial("touchTap", 1, { tapPos: [150, 92] });
  assert.notEqual(sections()[1], previous[1]);
  dial("touchTap", 1, { tapPos: [40, 92] });
  assert.deepEqual([...sections()], previous);
  assert.equal(commands.length, 0);
});

test("the Pantallas folder requests thumbnails only while open", async () => {
  notify({ t: "displays", l: [{ id: "7", n: "Monitor", w: 1920, h: 1080, act: true, x: 0.5, y: 0.5 }] });
  key(4);
  await waitFor(() => command("displays"), "requesting the thumbnails");
  assert.equal(command("displays").v, true);
  key(1);
  await waitFor(() => command("display"), "going to the display");
  assert.equal(command("display").id, "7");
  commands.length = 0;
  key(0);
  await waitFor(() => command("displays"), "no longer requesting them");
  assert.equal(command("displays").v, false);
});

test("a helper that closes halfway through a message does not spoil the next one", async () => {
  const helperModule = await import(MODULES + "helper.js");
  const { connection, macState } = helperModule;
  const socket = executed.find(([, a]) => a?.some((x) => String(x).endsWith("Panorama.app")))[1].at(-1);
  await new Promise((done) => helper.write('{"t":"state","openApps":["/Appl', done));
  await new Promise((done) => setTimeout(done, 100));
  helper.destroy();
  helper = net.connect(socket);
  await waitFor(() => helperModule.connection && helperModule.connection !== connection, "the new helper");
  notify({ ...macState, t: "state", vol: 0.123 });
  await waitFor(() => macState.vol === 0.123, "the first message of the new helper");
});

test("an accented letter split between two reads arrives whole", async () => {
  const { macState } = await import(MODULES + "helper.js");
  const line = Buffer.from(JSON.stringify({ ...macState, t: "state", wallpaper: "/Reunión.jpg" }) + "\n");
  const middleOfLetter = line.indexOf(Buffer.from("ó")) + 1;
  await new Promise((done) => helper.write(line.subarray(0, middleOfLetter), done));
  await new Promise((done) => setTimeout(done, 100));
  helper.write(line.subarray(middleOfLetter));
  await waitFor(() => macState.wallpaper.startsWith("/Reuni"), "the wallpaper");
  assert.equal(macState.wallpaper, "/Reunión.jpg");
});
