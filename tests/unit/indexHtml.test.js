import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("HTML loads locally bundled icons and a valid installable app manifest", () => {
  const html = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  const main = fs.readFileSync(path.join(projectRoot, "src/main.jsx"), "utf8");
  const manifest = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "public/manifest.json"), "utf8")
  );

  assert.match(main, /import ["']bootstrap-icons\/font\/bootstrap-icons\.css["']/);
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/bootstrap-icons/);
  assert.match(html, /<link rel="manifest" href="\/manifest\.json"\s*\/?>/);
  assert.match(html, /<meta name="theme-color" content="#863bff"\s*\/?>/);
  assert.equal(manifest.name, "MenuNova");
  assert.equal(manifest.short_name, "MenuNova");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#863bff");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);

  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(projectRoot, "public", icon.src.replace(/^\//, ""))));
  }
});
