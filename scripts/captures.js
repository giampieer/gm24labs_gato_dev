// Records the animated images of the manuals: the plugin's own drawing code, with a clock moved by hand and
// made-up data. Nothing comes from this Mac except the app icons.
// Usage: npm run captures [name...]        needs macOS and img2webp (brew install webp)
import childProcess from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const run = childProcess.execFileSync;
const { executed } = await import("../test/setup.js"); // from here on, a temporary home and a simulated macOS

const ROOT = path.join(import.meta.dirname, "..");
const JS = path.join(ROOT, "plugin/com.gm24labs.panorama.sdPlugin/bin/js/");
const DATA = process.env.PANORAMA_DATA;
const FRAMES_PER_SECOND = 15;
const wanted = process.argv.slice(2);

/* Every date the plugin asks for comes from this clock */
const RealDate = Date;
let now = new RealDate(2026, 11, 22, 17, 40, 12).getTime();
globalThis.Date = class extends RealDate {
  constructor(...values) {
    super(...(values.length ? values : [now]));
  }
  static now() {
    return now;
  }
};

/* What the plugin reads when it starts */
const save = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
};
const inSeconds = (days, hours, minutes) => now / 1e3 + ((days * 24 + hours) * 60 + minutes) * 60 + 34;
for (const [account, five, seven] of [
  ["demo", 41, 22],
  ["prueba", 68, 35],
]) {
  fs.mkdirSync(path.join(process.env.HOME, ".ccs/instances", account, "projects"), { recursive: true });
  save(path.join(DATA, "limites", account + ".json"), {
    five_hour: { used_percentage: five, resets_at: inSeconds(0, 2, 11) },
    seven_day: { used_percentage: seven, resets_at: inSeconds(4, 19, 5) },
  });
}
save(path.join(DATA, "ahorro.json"), {
  simbolo: "$",
  total: [900, 1500, 2100, 2700, 3000, 3600, 3900, 4200, 4500, 4800, 5400],
  mes: [900, 600, 600, 600, 300, 600, 300, 300, 300, 300, 600],
});

const { createCanvas } = await import(path.join(JS, "../../node_modules/@napi-rs/canvas/index.js")).then(
  (m) => m.default ?? m,
);
const load = (name) => import(path.join(JS, name));
const [config, state, helper, background, drawing, util] = await Promise.all(
  ["config", "state", "helper", "drawing/background", "drawing/canvas", "util"].map((n) => load(n + ".js")),
);
const [apps, audio, bluetooth, calls, chat, claude, displays, emulators, folders] = await Promise.all(
  ["apps", "audio", "bluetooth", "calls", "chat", "claude", "displays", "emulators", "folders"].map((n) =>
    load(`features/${n}.js`),
  ),
);
const [monito, notifications, savings, system, terminal, wallpapers, weather, widgets] = await Promise.all(
  ["monito", "notifications", "savings", "system", "terminal", "wallpapers", "weather", "widgets"].map((n) =>
    load(`features/${n}.js`),
  ),
);
const { drawKey } = await load("views/keys.js");
const { drawStrip } = await load("views/strip.js");
const { settings } = config;
const { ui } = state;
const { STRIP_Y, keyX, keyY } = drawing;

/* ---------- The simulated helper: it only returns app icons ---------- */
const ICON_SCRIPT = `ObjC.import("AppKit");
function run([app, out]) {
  const size = $.NSMakeSize(288, 288);
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, 288, 288, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  $.NSWorkspace.sharedWorkspace.iconForFile(app).drawInRect($.NSMakeRect(0, 0, size.width, size.height));
  rep.representationUsingTypeProperties(4, $()).writeToFileAtomically(out, true);
}`;
helper.startHelper(() => {});
const launched = () => executed.flatMap(([, a]) => a ?? []).find((a) => String(a).endsWith(".sock"));
while (!launched()) await new Promise((done) => setTimeout(done, 20));
const plugin = net.connect(launched());
await new Promise((done) => plugin.once("connect", done));
let rest = "";
plugin.on("data", (data) => {
  const lines = (rest + data).split("\n");
  rest = lines.pop();
  for (const order of lines.map((line) => JSON.parse(line))) {
    if (order.c !== "icon") continue;
    fs.mkdirSync(path.dirname(order.out), { recursive: true });
    if (fs.existsSync(order.p))
      run("/usr/bin/osascript", ["-l", "JavaScript", "-e", ICON_SCRIPT, order.p, order.out]);
    apps.onIcon({ p: order.p });
  }
});
while (!helper.connection) await new Promise((done) => setTimeout(done, 20));

/* ---------- Made-up data ---------- */
/* The Apps folder shows only apps that every Mac has: the ones installed on this one are nobody's business */
const DOCK = {
  Finder: "Finder",
  Safari: "Safari",
  Notes: "Notas",
  Calendar: "Calendario",
  Maps: "Mapas",
  Music: "Música",
  Photos: "Fotos",
  Reminders: "Recordatorios",
  Mail: "Mail",
  Weather: "Tiempo",
  Books: "Libros",
  Podcasts: "Podcasts",
};
const FOLDER = {
  ...Object.fromEntries(Object.keys(DOCK).map((name) => [name, `/System/Applications/${name}.app`])),
  Finder: "/System/Library/CoreServices/Finder.app",
  Safari: "/Applications/Safari.app",
  ...Object.fromEntries(
    ["WhatsApp", "Visual Studio Code", "Microsoft Teams"].map((name) => [name, `/Applications/${name}.app`]),
  ),
};
for (const file of Object.values(FOLDER)) await apps.loadIcon(file);
for (const [name, shown] of Object.entries(DOCK)) {
  apps.dockApps.push(FOLDER[name]);
  apps.appNames[FOLDER[name]] = shown;
}
for (const name of ["Safari", "Notes"]) apps.appStates[FOLDER[name]] = { s: "open" };
helper.macState.ax = true;

settings.files = [];
settings.myApps = [FOLDER.Notes, FOLDER.Maps, FOLDER.Photos];
settings.chat = { n: "Contacto", tel: "" };
settings.out = 60;
await wallpapers.loadMacWallpaper();
chat.loadChat();
chat.chat.color = "#e8388a";
chat.chat.unread = 2;

const picture = (width, height, draw) => {
  const canvas = createCanvas(width, height);
  draw(canvas.getContext("2d"));
  return canvas;
};
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "captures-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
const savePicture = (name, canvas) => {
  const file = path.join(temp, name);
  fs.writeFileSync(file, canvas.toBuffer("image/png"));
  return file;
};

const cover = picture(300, 300, (c) => {
  const sky = c.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, "#1c1547");
  sky.addColorStop(1, "#7a3f86");
  c.fillStyle = sky;
  c.fillRect(0, 0, 300, 300);
  c.fillStyle = "#ffd58f";
  c.beginPath();
  c.arc(150, 115, 74, 0, 7);
  c.fill();
  for (const [color, points] of [
    ["#46307a", [0, 300, 90, 150, 190, 300]],
    ["#2b1d57", [80, 300, 205, 130, 330, 300]],
  ]) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fill();
  }
});
await audio.onMedia({
  l: [
    {
      id: "video",
      b: "com.apple.Safari",
      t: "Video de ejemplo",
      s: "youtube.com",
      cov: savePicture("cover.png", cover),
      d: 360,
      pos: 125,
      play: true,
    },
  ],
});
audio.setCoverProgress(1);

const desktop = (colors, windows) =>
  picture(480, 300, (c) => {
    const back = c.createLinearGradient(0, 0, 480, 300);
    colors.forEach((color, i) => back.addColorStop(i / (colors.length - 1), color));
    c.fillStyle = back;
    c.fillRect(0, 0, 480, 300);
    for (const [x, y, w, h, fill, ink] of windows) {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(x, y, w, h, 12);
      c.fill();
      c.fillStyle = ink;
      for (let i = 0; i < (h - 40) / 18; i++)
        c.fillRect(x + 18, y + 26 + i * 18, (w - 36) * (0.45 + ((i * 7) % 6) / 11), 7);
    }
  });
const miniatures = [
  savePicture("laptop.png", desktop(["#5a2a0c", "#e6923a"], [[90, 50, 300, 200, "#f4f1ec", "#9a938a"]])),
  savePicture(
    "monitor.png",
    desktop(
      ["#0d2c6b", "#3f8cff"],
      [
        [30, 40, 250, 210, "#12203f", "#8db8ff"],
        [240, 90, 215, 180, "#07130b", "#30d158"],
      ],
    ),
  ),
];
const showDisplays = () =>
  displays.onDisplays({
    l: [
      { id: 1, n: "Pantalla 1", w: 1512, h: 945, act: false, x: 0.5, y: 0.5, mini: miniatures[0], v: 1 },
      { id: 2, n: "Pantalla 2", w: 1920, h: 1200, act: true, x: 0.3, y: 0.3, mini: miniatures[1], v: 1 },
    ],
  });
await showDisplays();

emulators.emulators.push(
  { id: "and:pixel", n: "Pixel 9", a: true, tab: false, on: true },
  { id: "and:tablet", n: "Tablet", a: true, tab: true, on: false },
  { id: "ios:phone", n: "iPhone 17 Pro", a: false, tab: false, on: false },
  { id: "ios:pad", n: "iPad Air", a: false, tab: true, on: false },
);

const [GRAY, BLUE, GREEN, RED, YELLOW, WHITE] = [
  "#9aa0a6",
  "#6cb6ff",
  "#30d158",
  "#ff6b61",
  "#ffc24d",
  "#e8eaed",
];
const request = (i) => [
  [["GET ", "POST", "GET "][i % 3] + " ", BLUE],
  [["/inicio ", "/api/pagos ", "/api/pedidos "][(i * 2) % 3], WHITE],
  [i % 5 === 3 ? "304 " : "200 ", i % 5 === 3 ? YELLOW : GREEN],
  [`${7 + ((i * 13) % 40)} ms`, GRAY],
];
const passed = (i) => [
  ["✔ ", GREEN],
  [
    ["carrito suma", "sesión valida", "correo borra", "pago guarda"][i % 4] +
      ` ${1 + ((i * 7) % 9)}.${i % 10}`,
    WHITE,
  ],
];
const logged = (i) => [
  [`17:40:${String((12 + i) % 60).padStart(2, "0")} `, GRAY],
  i % 4 === 2 ? ["AVISO ", YELLOW] : ["INFO ", BLUE],
  [["copia lista", "correo enviado", "reintento"][i % 3], WHITE],
];
const work = [
  [
    ["● ", GREEN],
    ["Leí carrito.js", WHITE],
  ],
  [
    ["● ", GREEN],
    ["Edité carrito.test.js", WHITE],
  ],
  [["  + suma dos productos", GREEN]],
  [["  + descuento vacío", GREEN]],
  [
    ["● ", GREEN],
    ["Ejecuté las pruebas", WHITE],
  ],
  [["  12 pasan, 0 fallan", GRAY]],
];
const TABS = [
  ["servidor", request, 0.35],
  ["claude", (i) => work[i % work.length], 0.8],
  ["pruebas", passed, 0.5],
  ["git", null],
  ["registros", logged, 0.6],
];
TABS.forEach(([name, line], i) =>
  terminal.tabs.push({
    id: "tab-" + i,
    v: 1,
    n: name,
    act: i === 1,
    changedAt: -9,
    asks: false,
    l: line
      ? Array.from({ length: 8 }, (_, j) => line(j))
      : [
          [
            ["$ ", GREEN],
            ["git status", WHITE],
          ],
          [
            ["En la rama ", WHITE],
            ["main", BLUE],
          ],
          [["modificado: carrito.js", RED]],
          [["nuevo: carrito.test.js", GREEN]],
          [["$ ", GREEN]],
        ],
  }),
);
await terminal.goToTab("tab-1");

bluetooth.setSelectedDevice({ g: "pods", n: "AirPods", a: "", s: "on", b: 0.76, p: null });
weather.setForecast({
  n: "",
  t: Array.from({ length: 72 }, (_, i) => new RealDate(2026, 11, 22).getTime() / 1e3 + i * 3600),
  v: Array.from({ length: 72 }, (_, i) => 21 - Math.abs(17 - (i % 24)) * 0.7),
  c: Array.from({ length: 72 }, (_, i) => (i % 24 > 18 ? 61 : i % 24 > 17 ? 3 : 0)),
  o: 0,
  a: { temperature_2m: 21, weather_code: 0 },
});
claude.startClaude();
await new Promise((done) => setTimeout(done, 400));
const load60 = (i) => 0.3 + 0.16 * Math.sin(i * 0.31) + 0.1 * Math.sin(i * 0.83) + 0.06 * Math.sin(i * 1.9);
system.system.cpu.splice(0, 60, ...Array.from({ length: 60 }, (_, i) => load60(i)));

const video = { d: 640, pos: 128, play: true };
const FRONT = {
  video: {
    n: "Safari",
    b: "com.apple.Safari",
    p: FOLDER.Safari,
    url: "https://www.youtube.com/watch?v=demo",
    ti: "Video de ejemplo",
    v: video,
  },
  code: {
    n: "Code",
    b: "com.microsoft.VSCode",
    p: FOLDER["Visual Studio Code"],
    url: "",
    ti: "servidor.js",
    v: null,
  },
  none: { n: "Calculadora", b: "com.apple.calculator", p: "", url: "", ti: "", v: null, menu: [] },
};

/* ---------- One step of the clock: the same work as drawFrame in frames.js ---------- */
let time = 20;
let lines = 100;
const written = TABS.map(() => time);

function step(dt) {
  time += dt;
  now += dt * 1e3;
  state.setTime(time);
  audio.setTimeStep(dt);
  const k = 1 - 0.02 ** (dt * 3);
  state.smooth.bri += (settings.bri - state.smooth.bri) * k;
  state.smooth.out += (settings.out - state.smooth.out) * k;
  /* the plugin reads the empty history again every so often */
  Object.assign(claude.usageOf(0), { s: 1, tok: 1_740_000 });
  state.smooth.tok = 1_740_000;
  audio.updateSpectrum();
  audio.setCoverProgress(1);
  audio.setTrackPosition(audio.trackPosition + dt);
  const hit = (audio.spectrum[2] + audio.spectrum[4]) / 2;
  audio.setBeat(audio.beat + (hit - audio.beat) * (1 - 0.5 ** (dt * 10)));
  video.pos += dt;
  if (ui.flip && time - ui.flip.t > 0.5) ui.flip = null;
  TABS.forEach(([, line, every], i) => {
    if (!line || time - written[i] < every) return;
    written[i] = time;
    terminal.tabs[i].l.push(line(lines++));
    terminal.tabs[i].changedAt = time;
  });
  if (Math.floor(time * 4) !== Math.floor((time - dt) * 4)) {
    system.system.cpu.push(load60(Math.floor(time * 4)));
    system.system.cpu.shift();
  }
}

/* ---------- Drawing ---------- */
const FINAL = `saturate(${1 + settings.col * 0.0032}) contrast(${1 + settings.col * 0.0006})`;

function paintKeys(ctx, top, gap) {
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(34 + 200 * (i % 4), top + (i < 4 ? 0 : gap));
    ctx.beginPath();
    ctx.roundRect(0, 0, 132, 132, 20);
    ctx.clip();
    ctx.scale(0.88, 0.88);
    ctx.translate(-keyX(i), -keyY(i));
    drawKey(ctx, i);
    ctx.restore();
  }
}

function paintStrip(ctx, x, y, from = 0, width = 800) {
  ctx.save();
  ctx.translate(x - from, y - STRIP_Y);
  ctx.beginPath();
  ctx.roundRect(from, STRIP_Y, width, 100, 14);
  ctx.clip();
  if (calls.call?.e === "incoming") {
    background.paintBackground(ctx, 0, STRIP_Y, 800, 100, 0.3, true);
    calls.drawIncomingCall(ctx);
  } else {
    drawStrip(ctx);
    notifications.drawNotifications(ctx);
  }
  ctx.restore();
}

function paintDial(ctx, x, y, angle, pressed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pressed ? 0.92 : 1, pressed ? 0.92 : 1);
  ctx.fillStyle = "#3a3938";
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, 7);
  ctx.fill();
  ctx.rotate(angle);
  ctx.strokeStyle = "#57544f";
  ctx.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    ctx.rotate(util.TAU / 48);
    ctx.beginPath();
    ctx.moveTo(0, -37);
    ctx.lineTo(0, -31);
    ctx.stroke();
  }
  ctx.fillStyle = "#e6923a";
  ctx.beginPath();
  ctx.roundRect(-2.5, -28, 5, 14, 2.5);
  ctx.fill();
  ctx.restore();
}

/* script: [[second, action]...]. The first moments, before second 0, are not recorded */
async function record(name, { width, height, scale, seconds, script = [], paint, quality = 82 }) {
  if (wanted.length && !wanted.includes(name)) return;
  const frames = [];
  const pending = [...script];
  const total = Math.round(seconds * FRAMES_PER_SECOND);
  for (let i = 0; i < 20; i++) step(1 / 30);
  for (let f = 0; f < total; f++) {
    while (pending.length && pending[0][0] <= f / FRAMES_PER_SECOND) await pending.shift()[1]();
    /* two steps per image: the short bounces keep their shape */
    for (let i = 0; i < 2; i++) step(0.5 / FRAMES_PER_SECOND);
    const raw = createCanvas(width * scale, height * scale);
    const ctx = raw.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.scale(scale, scale);
    paint(ctx);
    const canvas = createCanvas(raw.width, raw.height);
    const final = canvas.getContext("2d");
    final.filter = FINAL;
    final.drawImage(raw, 0, 0);
    frames.push(savePicture(`${name}-${String(f).padStart(3, "0")}.png`, canvas));
  }
  const out = path.join(ROOT, "docs/img", name + ".webp");
  run(
    "img2webp",
    [
      "-loop",
      "0",
      "-d",
      String(Math.round(1000 / FRAMES_PER_SECOND)),
      "-lossy",
      "-q",
      String(quality),
      "-m",
      "4",
      ...frames,
      "-o",
      out,
    ],
    { stdio: "ignore" },
  );
  console.log(`${name}.webp  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}

const press = (i, view) => () => {
  ui.press[folders.visibleKeys()[i]] = time;
  if (view) folders.openFolder(i, view, 0);
};
const reset = (view = "root") => {
  Object.assign(ui, { view, sub: 0, flip: null, press: {} });
};
const setWidgets = (...list) => (settings.widgetsByPage[state.currentPage()] = list);
const mainWidgets = () => setWidgets("brillo", "salida", "sonando", "monito");

/* ---------- The captures ---------- */
const incoming = (on) =>
  calls.onCallMessage({ on, app: "com.microsoft.teams2", x: ["Contacto demo te está llamando"], b: true });
async function endCall() {
  helper.macState.micApps = [];
  if (calls.call?.e === "incoming") incoming(false);
  await calls.checkCalls();
  now += 1600;
  await calls.checkCalls();
}
const MESSAGES = [
  ["WhatsApp", "WhatsApp", "Contacto", "Mensaje de ejemplo"],
  ["Microsoft Teams", "Teams", "Grupo de ejemplo", "Usuario demo: este es un mensaje de prueba"],
  ["Calendar", "Calendario", "Evento de ejemplo", "Empieza en 10 minutos"],
];
const notify = (i) => () => {
  const [file, app, title, body] = MESSAGES[i];
  notifications.onNotification({
    k: "",
    p: FOLDER[file],
    app,
    d: "",
    x: [
      ["title", title],
      ["body", body],
    ],
  });
};

const dials = [0, 0, 0, 0];
const turned = [0, 0, 0, 0];
let pressedDial = -1;
const turn = (i, by, setting) => () => {
  dials[i] += by * 0.09;
  settings[setting] = Math.max(0, Math.min(100, settings[setting] + by));
};
mainWidgets();
monito.onFrontAppChanged(FRONT.video);
reset();
await record("main", {
  width: 832,
  height: 640,
  scale: 1.25,
  seconds: 11,
  script: [
    [1, turn(1, 12, "out")],
    [1.4, turn(1, 12, "out")],
    [2.6, press(0, "claude")],
    [4.4, press(0, "root")],
    [5.2, press(5, "term")],
    [7.2, press(0, "root")],
    [8, () => incoming(true)],
    [10, () => (pressedDial = 2)],
    [10.3, async () => ((pressedDial = -1), await endCall())],
    [10.4, turn(1, -24, "out")],
  ],
  paint(ctx) {
    ctx.fillStyle = "#1b1a19";
    ctx.beginPath();
    ctx.roundRect(0, 0, 832, 640, 44);
    ctx.fill();
    ctx.save();
    ctx.translate(16, 0);
    paintKeys(ctx, 30, 152);
    paintStrip(ctx, 0, 372);
    for (let i = 0; i < 4; i++) {
      turned[i] += (dials[i] - turned[i]) * 0.3;
      paintDial(ctx, 100 + 200 * i, 556, turned[i], pressedDial === i);
    }
    ctx.restore();
  },
});
settings.out = 60;

for (const [name, key, view, script = []] of [
  ["folder-claude", 0, "claude", [[2.4, press(4)]]],
  ["folder-apps", 1, "apps", [[2.4, press(2)]]],
  [
    "folder-shortcuts",
    2,
    "shortcuts",
    [
      [2.2, press(1)],
      [2.25, () => (state.state.mic = false)],
      [3.4, press(1)],
      [3.45, () => (state.state.mic = true)],
    ],
  ],
  [
    "folder-emulators",
    3,
    "emu",
    [
      [1.8, press(3)],
      [1.85, () => (emulators.emulators[2].startedAt = time)],
      [3.6, () => (emulators.emulators[2].on = true)],
    ],
  ],
  [
    "folder-displays",
    4,
    "displays",
    [
      [1.4, () => Object.assign(displays.displays[1], { x: 0.75, y: 0.6 })],
      [2.6, press(1)],
      [
        2.65,
        () => {
          Object.assign(displays.displays[0], { act: true, x: 0.5, y: 0.5 });
          displays.displays[1].act = false;
        },
      ],
    ],
  ],
  ["folder-terminal", 5, "term", [[3.4, () => (terminal.tabs[1].asks = true)]]],
  ["folder-my-apps", 7, "fav", [[2.4, press(2)]]],
]) {
  reset();
  await record(name, {
    width: 800,
    height: 300,
    scale: 1.25,
    seconds: 5,
    script: [[0.4, press(key, view)], ...script],
    paint(ctx) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 800, 300);
      paintKeys(ctx, 8, 148);
    },
  });
}
reset();
Object.assign(displays.displays[0], { act: false });
Object.assign(displays.displays[1], { act: true });
terminal.tabs[1].asks = false;

/* one section of the touch strip, or two */
const section = (name, widget, script = [], seconds = 4) => {
  mainWidgets();
  if (widget) setWidgets("brillo", "salida", widget, "monito");
  const from = widget === "monito" ? 600 : 400;
  if (widget === "monito") mainWidgets();
  return record(name, {
    width: 200,
    height: 100,
    scale: 2,
    seconds,
    script,
    paint: (ctx) => paintStrip(ctx, 0, 0, from, 200),
  });
};
mainWidgets();
await record("brightness-output", {
  width: 400,
  height: 100,
  scale: 2,
  seconds: 5,
  script: [
    [0.8, () => (settings.bri = 95)],
    [2, () => (settings.out = 85)],
    [3, () => (settings.bri = 70)],
    [3.8, () => (settings.out = 60)],
  ],
  paint: (ctx) => paintStrip(ctx, 0, 0, 0, 400),
});
await section("claude", "claude");
await section("now-playing", "sonando", [], 6);
await section(
  "bluetooth",
  "bt",
  [
    [1.6, () => bluetooth.setSelectedDevice({ g: "kb", n: "Teclado", a: "", s: "on", b: 0.42, p: null })],
    [3.2, () => bluetooth.setSelectedDevice({ g: "pods", n: "AirPods", a: "", s: "on", b: 0.76, p: null })],
  ],
  4.4,
);
await section(
  "clock",
  "hora",
  [
    [1.6, () => (state.state.city = 3)],
    [3.2, () => (state.state.city = 0)],
  ],
  4.6,
);
await section(
  "mac",
  "mac",
  [
    [2.2, () => ((system.system.mem = 11.4), (system.system.tot = 24), widgets.turnMac(2))],
    [4, () => widgets.turnMac(-2)],
  ],
  5,
);
await section(
  "weather",
  "clima",
  [
    [1.6, () => (state.state.hour = 2)],
    [3.6, () => (state.state.hour = 0)],
  ],
  4.6,
);
await section(
  "savings",
  "ahorro",
  [
    [1, () => savings.changeView(() => (savings.savingsView.i -= 1))],
    [2.6, () => savings.changeView(() => (savings.savingsView.i += 1))],
  ],
  4.4,
);

monito.onFrontAppChanged(FRONT.video);
await section("monito-video", "monito", [[1.4, () => ((video.pos += 10), monito.turnMonito(1))]], 4);
monito.onFrontAppChanged(FRONT.code);
await section(
  "monito-app",
  "monito",
  [
    [1, () => monito.turnMonito(1)],
    [1.6, () => monito.turnMonito(1)],
    [2.2, () => monito.turnMonito(1)],
    [2.8, () => monito.turnMonito(1)],
  ],
  4,
);
monito.onFrontAppChanged(FRONT.none);
await section("monito-unsupported", "monito");
helper.macState.micApps = ["com.microsoft.teams2"];
await calls.checkCalls();
now += 4000;
await calls.checkCalls();
await section(
  "monito-meeting",
  "monito",
  [
    [1.2, () => monito.touchMonito(30, 60, 200)],
    [2.8, () => monito.touchMonito(30, 60, 200)],
  ],
  4,
);
await endCall();

mainWidgets();
monito.onFrontAppChanged(FRONT.video);
const strip = { width: 800, height: 100, scale: 1.25, paint: (ctx) => paintStrip(ctx, 0, 0) };
await record("incoming-call", { ...strip, seconds: 4, script: [[0.6, () => incoming(true)]] });
await endCall();
await record("notifications", {
  ...strip,
  seconds: 5.4,
  script: [
    [0.5, notify(0)],
    [1.3, notify(1)],
    [2.1, notify(2)],
    [4.9, () => notifications.dismissNotifications()],
  ],
});
process.exit();
