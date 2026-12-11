import test from "node:test";
import assert from "node:assert/strict";
import { recognizeMealImage } from "../src/gemini-ai-service.js";
import { compressImage } from "../src/image-service.js";

function makeFakeImageFile({ type = "image/jpeg", size = 16 } = {}) {
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  return {
    type,
    size,
    name: "meal.jpg",
    async arrayBuffer() {
      return bytes.buffer;
    },
  };
}

function makeGeminiOkResponse(payloadObj) {
  return {
    ok: true,
    status: 200,
    async json() {
      return {
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(payloadObj) }],
            },
          },
        ],
      };
    },
  };
}

test("recognizeMealImage sends x-goog-api-key header, inline_data, and returns catalog items", async () => {
  let capturedUrl = "";
  let capturedOptions = null;

  const mockFetch = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return makeGeminiOkResponse({
      items: [
        { foodId: "salmon", amount: 120 },
        { foodId: "milk", amount: 250 },
      ],
    });
  };

  const result = await recognizeMealImage(makeFakeImageFile(), {
    fetchImpl: mockFetch,
    apiKey: "test-api-key",
    model: "gemini-3.8-flash",
  });

  assert.ok(!capturedUrl.includes("test-api-key"), "API key 不可出現在網址參數中");
  assert.equal(capturedOptions.headers["x-goog-api-key"], "test-api-key");

  const body = JSON.parse(capturedOptions.body);
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.ok(body.generationConfig.responseSchema);
  assert.equal(body.contents[0].parts[1].inline_data.mime_type, "image/jpeg");
  assert.ok(body.contents[0].parts[1].inline_data.data.length > 0);

  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].foodId, "salmon");
  assert.equal(result.items[0].amount, 120);
  assert.equal(result.items[0].unit, "g");
  assert.equal(result.items[1].foodId, "milk");
  assert.equal(result.items[1].unit, "g");
  assert.ok(result.items.every((item) => item.source === "ai" && item.aiEstimate));
  assert.match(result.note, /AI 影像辨識結果/);
});

test("recognizeMealImage drops invalid foodId and non-positive amounts", async () => {
  const mockFetch = async () =>
    makeGeminiOkResponse({
      items: [
        { foodId: "unknown-food", amount: 100 },
        { foodId: "rice", amount: -50 },
        { foodId: "egg", amount: 0 },
        { foodId: "chicken", amount: 150 },
      ],
    });

  const result = await recognizeMealImage(makeFakeImageFile(), {
    fetchImpl: mockFetch,
    apiKey: "test-api-key",
  });

  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].foodId, "chicken");
  assert.equal(result.items[0].amount, 150);
});

test("recognizeMealImage throws when all items are invalid or empty", async () => {
  const mockFetch = async () =>
    makeGeminiOkResponse({
      items: [{ foodId: "not-in-catalog", amount: 100 }],
    });

  await assert.rejects(
    () => recognizeMealImage(makeFakeImageFile(), { fetchImpl: mockFetch, apiKey: "test-api-key" }),
    /改用搜尋食物或手動輸入/,
  );
});

test("recognizeMealImage handles 429, 400/403, network failure, timeout, and invalid JSON", async () => {
  await assert.rejects(
    () =>
      recognizeMealImage(makeFakeImageFile(), {
        fetchImpl: async () => ({ ok: false, status: 429 }),
        apiKey: "test-api-key",
      }),
    /配額已用完/,
  );

  await assert.rejects(
    () =>
      recognizeMealImage(makeFakeImageFile(), {
        fetchImpl: async () => ({ ok: false, status: 403 }),
        apiKey: "test-api-key",
      }),
    /金鑰無效或受到網域限制阻擋/,
  );

  await assert.rejects(
    () =>
      recognizeMealImage(makeFakeImageFile(), {
        fetchImpl: async () => {
          throw new TypeError("Failed to fetch");
        },
        apiKey: "test-api-key",
      }),
    /網路連線失敗/,
  );

  await assert.rejects(
    () =>
      recognizeMealImage(makeFakeImageFile(), {
        fetchImpl: async (_url, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
        apiKey: "test-api-key",
        timeoutMs: 10,
      }),
    /辨識逾時/,
  );

  await assert.rejects(
    () =>
      recognizeMealImage(makeFakeImageFile(), {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          async json() {
            return { candidates: [{ content: { parts: [{ text: "not-json{" }] } }] };
          },
        }),
        apiKey: "test-api-key",
      }),
    /非合法 JSON/,
  );
});

test("recognizeMealImage rejects unsupported and oversized files", async () => {
  await assert.rejects(
    () => recognizeMealImage({ type: "image/gif", size: 10 }, { apiKey: "test-api-key" }),
    /只支援 JPG/,
  );
  await assert.rejects(
    () => recognizeMealImage({ type: "image/png", size: 6 * 1024 * 1024 }, { apiKey: "test-api-key" }),
    /小於 5 MB/,
  );
});

test("local image preparation rejects unsupported formats before processing", async () => {
  await assert.rejects(() => compressImage({ type: "image/gif", size: 10 }), /只支援 JPG/);
});

