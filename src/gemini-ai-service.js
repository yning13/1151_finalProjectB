import { FOOD_CATALOG, getFoodById } from "./food-catalog.js";
import { makeCatalogItem } from "./domain.js";
import { GEMINI_MODEL, getGeminiApiKey } from "./gemini-config.js";

const DEFAULT_TIMEOUT_MS = 45_000;
// 主模型暫時過載（HTTP 503/500）時，依序改試的備援模型。
const FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];
const MAX_REASONABLE_AMOUNT = 10_000;
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

async function fileToBase64(file) {
  if (typeof file?.arrayBuffer !== "function") {
    throw new Error("無法讀取圖片內容，請重新選擇照片。");
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function buildCatalogPrompt() {
  const catalogLines = FOOD_CATALOG.map(
    (food) => `- ${food.id}: ${food.name}（單位：${food.unit}）`,
  ).join("\n");

  return [
    "請辨識這張餐點照片中的食物，並僅從以下食物目錄中挑選最符合的項目與估計份量。",
    "規則：",
    "1. foodId 必須完全符合目錄中的 ID，不可自創 ID。",
    "2. amount 請依該食物在目錄中指定的單位（g 或 ml）估計正數份量。",
    "3. 若照片中沒有任何符合目錄的食物，請回傳空陣列 items: []。",
    "",
    "食物目錄：",
    catalogLines,
  ].join("\n");
}

function buildResponseSchema() {
  return {
    type: "OBJECT",
    properties: {
      items: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            foodId: {
              type: "STRING",
              enum: FOOD_CATALOG.map((food) => food.id),
            },
            amount: {
              type: "NUMBER",
            },
          },
          required: ["foodId", "amount"],
        },
      },
    },
    required: ["items"],
  };
}

function parseAndValidateItems(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("辨識服務回傳格式異常（非合法 JSON），請稍後再試或改用手動搜尋。");
  }

  const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
  const validItems = [];

  for (const entry of rawItems) {
    const food = getFoodById(entry?.foodId);
    const amount = Number(entry?.amount);
    if (!food) continue;
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_REASONABLE_AMOUNT) continue;
    const roundedAmount = Math.round(amount * 10) / 10;
    validItems.push(makeCatalogItem(food, roundedAmount, "ai"));
  }

  if (!validItems.length) {
    throw new Error("無法從照片中辨識出目錄內的餐點項目，請改用搜尋食物或手動輸入。");
  }

  return validItems;
}

export async function recognizeMealImage(file, options = {}) {
  if (!file) throw new Error("請先選擇一張餐點照片。");
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error("目前只支援 JPG、PNG 或 WebP 圖片。");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("照片需小於 5 MB，請選擇較小的圖片。");
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const apiKey = options.apiKey ?? getGeminiApiKey();
  const model = options.model ?? GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!apiKey) {
    throw new Error("尚未設定 Gemini API 金鑰，請先完成 src/gemini-config.js 設定。");
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("目前環境不支援網路請求，請改用手動搜尋。");
  }

  const base64Data = await fileToBase64(file);
  const payload = {
    contents: [
      {
        parts: [
          { text: buildCatalogPrompt() },
          {
            inline_data: {
              mime_type: file.type || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: buildResponseSchema(),
    },
  };

  const candidates = options.model ? [model] : [model, ...FALLBACK_MODELS.filter((name) => name !== model)];
  let response;
  for (const candidate of candidates) {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(candidate)}:generateContent`;
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (error) {
      if (error?.name === "AbortError") {
        throw new Error("辨識逾時（超過 45 秒），請稍後再試或改用手動搜尋。");
      }
      throw new Error("網路連線失敗，無法連線至 Google Gemini，請檢查網路狀態後再試。");
    } finally {
      clearTimeout(timerId);
    }
    if (response.status !== 503 && response.status !== 500) break;
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("API 免費配額已用完或請求過於頻繁（429），請稍後再試。");
    }
    if (response.status === 400 || response.status === 403) {
      throw new Error("API 金鑰無效或受到網域限制阻擋（400/403），請檢查金鑰與網域設定。");
    }
    throw new Error(`辨識服務發生錯誤（HTTP ${response.status}），請稍後再試。`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("辨識服務回傳格式異常（非合法 JSON），請稍後再試或改用手動搜尋。");
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("辨識服務回傳格式異常（非合法 JSON），請稍後再試或改用手動搜尋。");
  }

  const items = parseAndValidateItems(rawText);
  return {
    note: "AI 影像辨識結果：以上為估算候選，請依實際餐點確認或修改後再加入紀錄。",
    items,
  };
}

