// 課程展示用的模擬目錄；這個標記不是正式營養資料來源或官方版本。
export const FOOD_DATASET_VERSION = "demo-unverified-v1";

export const FOOD_CATALOG = [
  { id: "rice", name: "白飯", aliases: ["米飯", "飯"], category: "主食", baseAmount: 100, unit: "g", calories: 130, protein: 2.4, carbs: 28.6, fat: 0.3 },
  { id: "quinoa", name: "藜麥（熟）", aliases: ["藜麥"], category: "主食", baseAmount: 100, unit: "g", calories: 120, protein: 4.4, carbs: 21.3, fat: 1.9 },
  { id: "sweet-potato", name: "地瓜", aliases: ["番薯"], category: "主食", baseAmount: 100, unit: "g", calories: 86, protein: 1.6, carbs: 20.1, fat: 0.1 },
  { id: "bread", name: "全麥吐司", aliases: ["吐司", "麵包"], category: "主食", baseAmount: 100, unit: "g", calories: 265, protein: 9, carbs: 49, fat: 3.2 },
  { id: "oats", name: "燕麥", aliases: ["燕麥片"], category: "主食", baseAmount: 100, unit: "g", calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
  { id: "chicken", name: "雞胸肉", aliases: ["雞肉", "雞胸"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { id: "salmon", name: "鮭魚", aliases: ["鮭魚排"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 208, protein: 20.4, carbs: 0, fat: 13.4 },
  { id: "egg", name: "雞蛋", aliases: ["蛋", "水煮蛋"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 155, protein: 13, carbs: 1.1, fat: 11 },
  { id: "tofu", name: "板豆腐", aliases: ["豆腐"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 76, protein: 8, carbs: 1.9, fat: 4.8 },
  { id: "beef", name: "瘦牛肉", aliases: ["牛肉"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 190, protein: 27, carbs: 0, fat: 8 },
  { id: "pork", name: "豬里肌", aliases: ["豬肉"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 143, protein: 21, carbs: 0, fat: 5 },
  { id: "shrimp", name: "蝦仁", aliases: ["蝦"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 99, protein: 24, carbs: 0, fat: 0.3 },
  { id: "edamame", name: "毛豆", aliases: ["青豆"], category: "蛋白質", baseAmount: 100, unit: "g", calories: 121, protein: 12, carbs: 8.9, fat: 5.2 },
  { id: "broccoli", name: "花椰菜", aliases: ["青花菜", "綠花椰"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4 },
  { id: "spinach", name: "菠菜", aliases: ["青菜"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { id: "tomato", name: "番茄", aliases: ["蕃茄"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  { id: "avocado", name: "酪梨", aliases: ["牛油果"], category: "蔬菜", baseAmount: 100, unit: "g", calories: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  { id: "banana", name: "香蕉", aliases: [], category: "水果", baseAmount: 100, unit: "g", calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3 },
  { id: "apple", name: "蘋果", aliases: [], category: "水果", baseAmount: 100, unit: "g", calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2 },
  { id: "yogurt", name: "原味優格", aliases: ["優格"], category: "乳品", baseAmount: 100, unit: "g", calories: 59, protein: 10, carbs: 3.6, fat: 0.4 },
  { id: "milk", name: "鮮奶", aliases: ["牛奶"], category: "乳品", baseAmount: 100, unit: "ml", calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  { id: "almonds", name: "杏仁", aliases: ["杏仁果"], category: "堅果", baseAmount: 100, unit: "g", calories: 579, protein: 21, carbs: 22, fat: 50 },
  { id: "olive-oil", name: "橄欖油", aliases: ["油"], category: "調味", baseAmount: 100, unit: "g", calories: 884, protein: 0, carbs: 0, fat: 100 },
  { id: "rice-noodle", name: "米粉（熟）", aliases: ["米粉"], category: "主食", baseAmount: 100, unit: "g", calories: 109, protein: 1.8, carbs: 25, fat: 0.2 },
].map((food) => ({
  ...food,
  nutritionSource: "課程展示資料（來源未核實）",
  nutritionDatasetVersion: FOOD_DATASET_VERSION,
}));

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
