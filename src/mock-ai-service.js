import { getFoodById } from "./food-catalog.js";
import { makeCatalogItem } from "./domain.js";

const DEMO_RESULTS = [
  { foodId: "salmon", amount: 120 },
  { foodId: "quinoa", amount: 150 },
  { foodId: "avocado", amount: 40 },
  { foodId: "spinach", amount: 60 },
];

export async function recognizeMealImage(file) {
  if (!file) throw new Error("請先選擇一張餐點照片。");
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("目前只支援 JPG、PNG 或 WebP 圖片。");
  if (file.size > 5 * 1024 * 1024) throw new Error("照片需小於 5 MB，請選擇較小的圖片。");
  await new Promise((resolve) => setTimeout(resolve, 850));
  return {
    note: "模擬辨識結果：以下是示範候選，請依實際餐點確認或修改。",
    items: DEMO_RESULTS.map(({ foodId, amount }) => makeCatalogItem(getFoodById(foodId), amount, "ai")),
  };
}
