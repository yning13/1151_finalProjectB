import test from "node:test";
import assert from "node:assert/strict";
import { recognizeMealImage } from "../src/mock-ai-service.js";
import { compressImage } from "../src/image-service.js";

test("mock image recognition returns editable catalog-backed estimates", async () => {
  const result = await recognizeMealImage({ type: "image/png", size: 1024, name: "meal.png" });
  assert.equal(result.items.length, 4);
  assert.ok(result.items.every((item) => item.source === "ai" && item.aiEstimate));
  assert.ok(result.items.every((item) => item.foodId));
  assert.match(result.note, /模擬辨識結果/);
});

test("mock image recognition rejects unsupported and oversized files", async () => {
  await assert.rejects(() => recognizeMealImage({ type: "image/gif", size: 10 }), /只支援 JPG/);
  await assert.rejects(() => recognizeMealImage({ type: "image/png", size: 6 * 1024 * 1024 }), /小於 5 MB/);
});

test("local image preparation rejects unsupported formats before processing", async () => {
  await assert.rejects(() => compressImage({ type: "image/gif", size: 10 }), /只支援 JPG/);
});


