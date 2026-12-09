import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

const pageSource = fs.readFileSync(
  new URL("../../src/pages/Home.jsx", import.meta.url),
  "utf8"
);
const appSource = fs.readFileSync(
  new URL("../../src/App.jsx", import.meta.url),
  "utf8"
);
const cssSource = fs.readFileSync(
  new URL("../../src/pages/Home.css", import.meta.url),
  "utf8"
);

test("homepage section links resolve and placeholder links are absent", () => {
  const targets = [...pageSource.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
  const ids = new Set([...pageSource.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));

  assert.ok(targets.length > 0);
  for (const target of targets) assert.ok(ids.has(target), `Missing homepage section #${target}`);
  assert.doesNotMatch(pageSource, /href="#"/);
});

test("homepage exposes registration but keeps private login routes off the public page", () => {
  assert.match(pageSource, /navigate\("\/register"\)/);
  assert.match(pageSource, /to="\/register"/);
  assert.doesNotMatch(pageSource, /owner-login|admin-login|Owner login|Admin login|Sign Out|Dashboard/);
  assert.match(appSource, /path="\/owner-login\/:restaurantId"/);
  assert.match(appSource, /path="\/admin-login"/);
  assert.match(appSource, /path="\/owner\/:restaurantId"/);
  assert.match(appSource, /path="\/admin"/);
  assert.match(appSource, /path="\/register"/);
});

test("homepage avoids fabricated social proof and supports reduced motion", () => {
  assert.doesNotMatch(pageSource, /4,200|50K\+|22-Minute Average|TESTIMONIALS|href="#"/);
  assert.match(pageSource, /ILLUSTRATIVE EXAMPLE/);
  assert.match(pageSource, /MotionConfig reducedMotion="user"/);
  assert.match(cssSource, /prefers-reduced-motion:\s*reduce/);
});
