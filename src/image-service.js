// Prepare a selected image locally; this module never uploads it.
export async function compressImage(file, { maxDimension = 1600, quality = 0.82 } = {}) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("目前只支援 JPG、PNG 或 WebP 圖片。");
  if (file.size > 5 * 1024 * 1024) throw new Error("照片需小於 5 MB，請選擇較小的圖片。");
  if (typeof createImageBitmap !== "function") return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    if (width === bitmap.width && height === bitmap.height && file.size <= 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d", { alpha: false }).drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("圖片處理失敗，請重新選擇照片。")), "image/jpeg", quality));
    const compressed = new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg", lastModified: Date.now() });
    if (compressed.size > 5 * 1024 * 1024) throw new Error("圖片壓縮後仍超過 5 MB，請選擇較小的照片。");
    return compressed;
  } finally {
    bitmap.close?.();
  }
}
