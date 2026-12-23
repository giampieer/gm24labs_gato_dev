// Settings and data from disk, loaded in a real child process: setup.js would replace execFileSync with a stub.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const JS = path.join(import.meta.dirname, "../plugin/com.gm24labs.panorama.sdPlugin/bin/js");

test("saved settings load, and are written back with the same names", () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "gato-settings-"));
  const file = path.join(data, "ajustes.json");
  const before = {
    mias: ["/Applications/A.app", "/Applications/B.app", "/Applications/C.app"],
    ciudad: "Madrid",
    sec: Array(7).fill(["hora", "monito", "claude", "salida"]),
    chat: { n: "Demo", tel: "15555550100" },
    ubi: false,
    pidio: "gato_dev_v14",
    dim: 31,
    files: [{ path: "/Users/demo/video.mp4", n: "Mine", v: true }],
    unknown: "kept",
  };
  fs.writeFileSync(file, JSON.stringify(before));
  try {
    const script = `const m = await import(${JSON.stringify(path.join(JS, "config.js"))}); m.saveSettings();`;
    execFileSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, PANORAMA_DATA: data },
    });
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const name in before) assert.deepEqual(saved[name], before[name], name);
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test("savings with a typing mistake never leave amounts in the log", () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "gato-log-"));
  fs.writeFileSync(path.join(data, "ahorro.json"), '{"total":[5400,}');
  try {
    const script = `await import(${JSON.stringify(path.join(JS, "features/savings.js"))});`;
    execFileSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, PANORAMA_DATA: data },
    });
    const text = fs.readFileSync(path.join(data, "panorama.log"), "utf8");
    assert.match(text, /ERROR savings/);
    assert.doesNotMatch(text, /5400/);
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});
