// 營養資料來源：衛福部食藥署「食品營養成分資料庫」（整合編號見各筆 nutritionSource）。
// 數值為每 100 g；資料庫樣品多為生重或乾重，名稱已標示狀態。
// 尚未找到可對應官方樣品的項目（全麥吐司、原味優格、米粉）仍為展示資料，verified 為 false。
export const FOOD_DATASET_VERSION = "demo-unverified-v1"; // 僅用於尚未核實的展示資料
export const TFND_DATASET_UPDATED = "2026-10-05 08:34"; // 資料集在政府資料開放平臺的更新日期
export const TFND_RETRIEVED_ON = "2026-12-11"; // 本專案取得並核對資料的日期

const DEMO_SOURCE = "課程展示資料（來源未核實）";
const tfnd = (sampleId, sampleName) => ({
  nutritionSource: `衛福部食藥署食品營養成分資料庫｜整合編號 ${sampleId}｜${sampleName}`,
  nutritionDatasetVersion: `資料集更新日 ${TFND_DATASET_UPDATED}；取得日 ${TFND_RETRIEVED_ON}`,
  verified: true,
});
const demo = () => ({ nutritionSource: DEMO_SOURCE, nutritionDatasetVersion: FOOD_DATASET_VERSION, verified: false });

export const FOOD_CATALOG = [
  { id: "rice", name: "白飯（熟）", aliases: ["米飯", "飯", "白飯"], category: "主食", baseAmount: 100, unit: "g", calories: 183, protein: 3.1, carbs: 41, fat: 0.3, ...tfnd("A0550601", "白飯") },
  { id: "quinoa", name: "紅藜麥（生，乾）", aliases: ["藜麥"], category: "主食", baseAmount: 100, unit: "g", calories: 379, protein: 12.1, carbs: 66.8, fat: 6.7, ...tfnd("A1100101", "紅藜麥") },
  { id: "sweet-potato", name: "黃肉甘藷（生）", aliases: ["地瓜", "番薯", "甘藷"], category: "主食", baseAmount: 100, unit: "g", calories: 121, protein: 1.3, carbs: 27.8, fat: 0.2, ...tfnd("B0400601", "黃肉甘藷") },
  { id: "bread", name: "全麥吐司", aliases: ["吐司", "麵包"], category: "主食", baseAmount: 100, unit: "g", calories: 265, protein: 9, carbs: 49, fat: 3.2, ...demo() },
  { id: "oats", name: "燕麥（生，乾）", aliases: ["燕麥片", "燕麥"], category: "主食", baseAmount: 100, unit: "g", calories: 406, protein: 10.9, carbs: 67.4, fat: 10.2, ...tfnd("A0800101", "燕麥") },
  { id: "chicken", name: "雞胸肉（去皮，生）", aliases: ["雞肉", "雞胸"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 117, protein: 23.3, carbs: 0.6, fat: 1.9, ...tfnd("I0402402", "去皮清肉(肉雞)") },
  { id: "salmon", name: "鮭魚（去皮，生）", aliases: ["鮭魚排", "大西洋鮭魚"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 221, protein: 20.2, carbs: 0, fat: 14.9, ...tfnd("J04024", "大西洋鮭魚平均值(去皮)") },
  { id: "egg", name: "雞蛋（去殼，生）", aliases: ["蛋", "水煮蛋"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 135, protein: 12.7, carbs: 1.6, fat: 8.9, ...tfnd("K01001", "雞蛋平均值") },
  { id: "tofu", name: "板豆腐（傳統豆腐）", aliases: ["豆腐", "傳統豆腐"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 96, protein: 9.6, carbs: 1.9, fat: 5.5, ...tfnd("R4700902", "傳統豆腐(2022年取樣)") },
  { id: "beef", name: "牛腓力（生）", aliases: ["牛肉", "瘦牛肉", "腓力"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 143, protein: 20.7, carbs: 0.2, fat: 6, ...tfnd("I0106202", "腓力牛排(美牛)(2025年取樣)") },
  { id: "pork", name: "豬小里肌（生）", aliases: ["豬肉", "豬里肌", "里肌"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 139, protein: 21.1, carbs: 0, fat: 5.4, ...tfnd("I0306101", "豬小里肌") },
  { id: "shrimp", name: "白對蝦仁（去殼，生）", aliases: ["蝦", "蝦仁"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 99, protein: 21.3, carbs: 0, fat: 0.9, ...tfnd("J21009", "白對蝦平均值") },
  { id: "edamame", name: "毛豆仁（生）", aliases: ["毛豆", "青豆"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 129, protein: 14.6, carbs: 12.5, fat: 3.3, ...tfnd("H1100101", "毛豆仁") },
  { id: "broccoli", name: "青花菜（生）", aliases: ["花椰菜", "綠花椰", "青花菜"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 38, protein: 3.4, carbs: 6.5, fat: 0.4, ...tfnd("E5800402", "青花菜(2021年取樣)") },
  { id: "spinach", name: "菠菜（生）", aliases: ["青菜", "菠菜"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 18, protein: 2.2, carbs: 2.4, fat: 0.3, ...tfnd("E5000101", "菠菜") },
  { id: "tomato", name: "番茄（大番茄，紅色系，生）", aliases: ["蕃茄", "番茄"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 19, protein: 0.8, carbs: 4.1, fat: 0.1, ...tfnd("E74001", "大番茄平均值(紅色系)") },
  { id: "avocado", name: "酪梨（綠皮）", aliases: ["牛油果", "酪梨"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 65, protein: 1.6, carbs: 7.9, fat: 3.7, ...tfnd("D0900101", "酪梨(綠皮)") },
  { id: "banana", name: "香蕉（北蕉，去皮）", aliases: ["香蕉"], category: "水果", baseAmount: 100, unit: "g", calories: 85, protein: 1.5, carbs: 22.1, fat: 0.1, ...tfnd("D08001", "北蕉平均值") },
  { id: "apple", name: "蘋果（混色，去皮去核）", aliases: ["蘋果"], category: "水果", baseAmount: 100, unit: "g", calories: 51, protein: 0.2, carbs: 13.9, fat: 0.1, ...tfnd("D32004", "蘋果平均值(混色)") },
  { id: "yogurt", name: "原味優格", aliases: ["優格"], category: "乳品", baseAmount: 100, unit: "g", calories: 59, protein: 10, carbs: 3.6, fat: 0.4, ...demo() },
  { id: "milk", name: "全脂鮮乳", aliases: ["鮮奶", "牛奶", "鮮乳"], category: "乳品", baseAmount: 100, unit: "g", calories: 63, protein: 3.1, carbs: 4.8, fat: 3.6, ...tfnd("L01021", "全脂鮮乳平均值") },
  { id: "almonds", name: "杏仁（熟，甘扁桃仁）", aliases: ["杏仁果", "杏仁", "扁桃仁"], category: "堅果", baseAmount: 100, unit: "g", calories: 588, protein: 21.9, carbs: 23.2, fat: 49.8, ...tfnd("C0110201", "甘扁桃仁(熟)") },
  { id: "olive-oil", name: "橄欖油", aliases: ["油", "橄欖油"], category: "調味", baseAmount: 100, unit: "g", calories: 884, protein: 0, carbs: 0, fat: 100, ...tfnd("M2700101", "橄欖油") },
  { id: "rice-noodle", name: "米粉（熟）", aliases: ["米粉"], category: "主食", baseAmount: 100, unit: "g", calories: 109, protein: 1.8, carbs: 25, fat: 0.2, ...demo() },
];

// Household measures are opt-in and food-specific. Each conversion value is
// the number of the food's base units represented by one selectable unit.
// Keep this empty until a reliable source provides a conversion for that food.
export function getFoodUnitOptions(food) {
  if (!food) return [];
  const base = { label: food.unit, baseUnitsPerUnit: 1 };
  const options = Array.isArray(food.unitOptions) ? food.unitOptions : [];
  const seen = new Set([base.label]);
  return [base, ...options].filter((option) => {
    const factor = Number(option.baseUnitsPerUnit);
    if (!option.label || !Number.isFinite(factor) || factor <= 0 || seen.has(option.label)) return false;
    seen.add(option.label);
    return true;
  });
}

export function searchFoods(query) {
  const term = String(query || "").trim().toLocaleLowerCase("zh-TW");
  if (!term) return FOOD_CATALOG.slice(0, 8);
  return FOOD_CATALOG.filter((food) => [food.name, ...food.aliases].some((name) => name.toLocaleLowerCase("zh-TW").includes(term))).slice(0, 12);
}

export function getFoodById(id) {
  return FOOD_CATALOG.find((food) => food.id === id) || null;
}
