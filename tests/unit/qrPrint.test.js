import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

const pageSource = fs.readFileSync(
  new URL("../../src/pages/QRPrintPage.jsx", import.meta.url),
  "utf8"
);
const ownerQrSource = fs.readFileSync(
  new URL("../../src/pages/OwnerQrGenerator.jsx", import.meta.url),
  "utf8"
);

test("QR print page renders and prints its generated QR value", () => {
  assert.match(pageSource, /<QRCodeCanvas[\s\S]*?value=\{qrValue\}/);
  assert.match(pageSource, /if \(qrValue\) window\.print\(\)/);
  assert.doesNotMatch(pageSource, /\{\s*found\b/);
});

test("owner QR printing uses the locally generated canvas and escapes printed content", () => {
  assert.match(ownerQrSource, /canvas\.toDataURL\("image\/png"\)/);
  assert.match(ownerQrSource, /function escapeHtml/);
  assert.doesNotMatch(ownerQrSource, /api\.qrserver\.com/);
});
