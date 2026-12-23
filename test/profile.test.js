// The profile that profile.py creates must have the same pages as the plugin, in the same order.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { PAGES } from "../plugin/com.gm24labs.panorama.sdPlugin/bin/js/catalog.js";

const ROOT = path.join(import.meta.dirname, "../plugin");

test("profile.py creates the profile and updates the manifest", (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "profile-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.copyFileSync(
    path.join(ROOT, "com.gm24labs.panorama.sdPlugin/manifest.json"),
    path.join(folder, "manifest.json"),
  );
  execFileSync("python3", [path.join(ROOT, "src/profile.py"), "9", folder]);
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json"), "utf8"));
  assert.equal(manifest.Version, "1.10.0.0");
  assert.equal(manifest.Profiles[0].Name, "profiles/gato_dev_v9");
  const readNames = `import json,sys,zipfile
z=zipfile.ZipFile(sys.argv[1]);r=[n for n in z.namelist() if n.count("/")==1][0]
base=r.split("/")[0];ids=json.loads(z.read(r))["Pages"]["Pages"]
print(json.dumps([json.loads(z.read(f"{base}/Profiles/{i.upper()}/manifest.json"))["Name"] for i in ids]))`;
  const names = JSON.parse(
    execFileSync("python3", ["-c", readNames, path.join(folder, "profiles/gato_dev_v9.streamDeckProfile")]),
  );
  assert.deepEqual(
    names,
    PAGES.map((p) => p.n),
  );
});
