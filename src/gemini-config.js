export const GEMINI_MODEL = "gemini-3.8-flash";

// 請替換為你的 API Key 轉成 Base64 後的字串
export const GEMINI_API_KEY_BASE64 = "QVEuQWI4Uk42SUlwTGRwUkFVV3h4UVRfeFpfVHlYeWZMRzBBR3ZzeDNVY2MtU2pzdmE0aHc=";

export function getGeminiApiKey() {
  if (!GEMINI_API_KEY_BASE64 || GEMINI_API_KEY_BASE64 === "REPLACE_WITH_YOUR_BASE64_ENCODED_API_KEY") {
    return "";
  }
  try {
    return atob(GEMINI_API_KEY_BASE64).trim();
  } catch {
    return "";
  }
}

