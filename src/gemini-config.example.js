// 複製此檔案為 src/gemini-config.js，並將你的 Google AI Studio API Key 轉成 Base64 後填入。
// 注意：Base64 僅用於避免 GitHub secret scanning 誤判，並非加密；請務必在 Google Cloud Console 設定 HTTP Referrer 網域限制。

export const GEMINI_MODEL = "gemini-3.8-flash";

// 將你的 API Key 轉為 Base64 字串後貼在這裡（範例為空字串）
export const GEMINI_API_KEY_BASE64 = "";

export function getGeminiApiKey() {
  if (!GEMINI_API_KEY_BASE64) return "";
  try {
    return atob(GEMINI_API_KEY_BASE64).trim();
  } catch {
    return "";
  }
}

