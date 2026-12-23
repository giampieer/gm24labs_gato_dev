// Names that must not drift: values already stored on people's Macs, and messages shared by separate programs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import "./setup.js";

const PLUGIN = path.join(import.meta.dirname, "../plugin/com.gm24labs.panorama.sdPlugin");
const JS = path.join(PLUGIN, "bin/js");
const HELPER = path.join(import.meta.dirname, "../plugin/src/helper");
const PANEL = path.join(PLUGIN, "settings/settings.html");
const EVENTS = path.join(JS, "events.js");
const load = (file) => import(path.join(JS, file));

const readAll = (dir, extension) =>
  fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith(extension))
    .map((f) => fs.readFileSync(path.join(dir, f), "utf8"))
    .join("\n");
const matches = (text, pattern) => [...new Set([...text.matchAll(pattern)].map((m) => m[1]))].sort();
const missing = (used, known) => used.filter((name) => !known.includes(name));

const { handlers } = await load("helper.js");
await load("main.js");
const plugin = readAll(JS, ".js");
const helper = readAll(HELPER, ".swift");

test("identifiers stored in installed profiles stay the same", async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PLUGIN, "manifest.json"), "utf8"));
  assert.equal(manifest.UUID, "com.gm24labs.panorama");
  assert.deepEqual(
    manifest.Actions.map((a) => a.UUID),
    ["com.gm24labs.panorama.tecla", "com.gm24labs.panorama.franja"],
  );
  const { PAGES } = await load("catalog.js");
  assert.deepEqual(
    PAGES.map((p) => p.id),
    ["claude", "sonando", "bt", "hora", "mac", "clima", "ahorro"],
  );
});

test("widget identifiers stored in the settings stay the same", async () => {
  const { WIDGETS } = await load("features/widgets.js");
  assert.deepEqual(
    WIDGETS.map((w) => w[0]),
    ["brillo", "salida", "sonando", "monito", "micro", "claude", "bt", "hora", "mac", "clima", "ahorro"],
  );
});

test("every command the plugin sends is handled by the helper", () => {
  const sent = matches(plugin, /\bsendToHelper\(\{\s*c: "(\w+)"/g);
  assert.ok(sent.length > 15);
  assert.deepEqual(missing(sent, matches(helper, /case "(\w+)"/g)), []);
});

test("every field of a command is read by the helper", () => {
  const bodies = matches(plugin, /\bsendToHelper\(\{([\s\S]*?)\}\)/g);
  const sent = new Set(bodies.flatMap((body) => matches(body, /(?:^|,)\s*(\w+)(?=\s*(?:[:,]|$))/g)));
  assert.ok(sent.has("hangup") && sent.has("background"));
  assert.deepEqual(missing([...sent], matches(helper, /\bo\["(\w+)"\]/g)), []);
});

test("every message the helper sends is handled by the plugin", () => {
  const sent = matches(helper, /"t": "(\w+)"/g);
  assert.ok(sent.length > 12);
  assert.deepEqual(missing(sent, Object.keys(handlers)), []);
});

test("the plugin only reads state fields that the helper reports", () => {
  const report = helper.match(/let t1 = Timer[\s\S]*?\n {2}\]\n/)[0];
  const used = matches(plugin, /\bmacState\.(\w+)/g);
  assert.ok(used.length > 5);
  assert.deepEqual(missing(used, matches(report, /"(\w+)":/g)), []);
});

test("the settings panel and the plugin use the same names", () => {
  const panel = fs.readFileSync(PANEL, "utf8");
  const events = fs.readFileSync(EVENTS, "utf8");
  const requests = matches(panel, /\bsend\(\{ (\w+)/g);
  assert.ok(requests.length > 6);
  for (const name of requests) assert.match(events, new RegExp(`\\bp\\.${name}\\b|"${name}" in p\\b`), name);
  const fields = [...matches(panel, /data-k="(\w+)"/g), ...matches(panel, /\bsetOption\("(\w+)"/g)];
  const accepted = events.match(/for \(const k of \[([\s\S]*?)\]\)/)[1];
  assert.deepEqual(missing(fields, matches(accepted, /"(\w+)"/g)), []);
  assert.deepEqual(missing(matches(panel, /\bS\.(\w+)/g), matches(accepted, /"(\w+)"/g)), []);
  const reply = events.match(/payload: \{\n[\s\S]*?\n {4}\},\n/)[0];
  assert.deepEqual(
    missing(matches(panel, /\bo\.(\w+)/g), ["event", "payload", ...matches(reply, /^ {6}(\w+)[,:]/gm)]),
    [],
  );
});
