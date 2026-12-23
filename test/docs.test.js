// The documents: their links work and the download is the current version. And which installers are kept.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.join(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const all = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1]);
const REPOSITORY = "https://github.com/giampieer/gm24labs_gato_dev";

test("the download links ask for the current version", () => {
  const name = "gato_dev_v" + read("plugin/version.txt").trim();
  for (const file of ["README.md", "README.es.md", "docs/MANUAL.md"]) {
    const links = all(read(file), new RegExp(`${REPOSITORY}/releases/download/([^")]+)`, "g"));
    assert.ok(links.length, file);
    for (const link of links) assert.equal(link, `${name}/${name}.streamDeckPlugin`, file);
  }
});

test("the documents only link to files and sections that exist", () => {
  const slug = (title) =>
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_ -]/gu, "")
      .replaceAll(" ", "-");
  const documents = ["README.md", "README.es.md", "SECURITY.md", "CODE_OF_CONDUCT.md"].concat(
    fs
      .readdirSync(path.join(ROOT, "docs"))
      .filter((f) => f.endsWith(".md"))
      .map((f) => "docs/" + f),
  );
  for (const file of documents) {
    for (const link of all(read(file), /\]\(([^)\s]+)\)/g).filter((l) => !l.startsWith("http"))) {
      const [target, section] = link.split("#");
      const other = target ? path.join(path.dirname(file), target) : file;
      assert.ok(fs.existsSync(path.join(ROOT, other)), `${file}: ${link}`);
      if (section)
        assert.ok(
          all(read(other), /^#+ (.+)$/gm).some((t) => slug(t) === section),
          `${file}: ${link}`,
        );
    }
  }
});

test("only the current installer and the previous one are kept", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "releases-"));
  const keep = (version) =>
    execFileSync(path.join(ROOT, "plugin/keep-two.sh"), [folder, version], { encoding: "utf8" });
  const add = (name) => fs.writeFileSync(path.join(folder, `gato_dev_${name}.streamDeckPlugin`), name);
  const left = () =>
    fs
      .readdirSync(folder)
      .map((f) => f.slice(9).split(".")[0])
      .sort();
  try {
    add("v1");
    keep("1");
    assert.deepEqual(left(), ["v1"]);
    ["v2", "v9", "v10", "v14"].forEach(add);
    fs.writeFileSync(path.join(folder, "notes.txt"), "");
    keep("14");
    keep("14");
    assert.ok(fs.existsSync(path.join(folder, "notes.txt")));
    fs.rmSync(path.join(folder, "notes.txt"));
    assert.deepEqual(left(), ["v10_old", "v14"]);
    add("v15");
    keep("15");
    assert.deepEqual(left(), ["v14_old", "v15"]);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
