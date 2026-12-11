import test from "node:test";
import assert from "node:assert/strict";
import { FOOD_CATALOG, getFoodById } from "../src/food-catalog.js";

test("every catalog food has numeric nutrients and a traceable source", () => {
  assert.equal(FOOD_CATALOG.length, 24);
  for (const food of FOOD_CATALOG) {
    for (const key of ["calories", "protein", "carbs", "fat"]) {
      assert.ok(Number.isFinite(food[key]) && food[key] >= 0, `${food.id}.${key}`);
    }
    assert.ok(food.nutritionSource && food.nutritionDatasetVersion, `${food.id} source`);
    if (food.verified) assert.match(food.nutritionSource, /整合編號 [A-Z0-9]+/, `${food.id} sample id`);
    else assert.match(food.nutritionSource, /未核實/, `${food.id} demo label`);
  }
});

test("only the three foods without an official match remain unverified", () => {
  const unverified = FOOD_CATALOG.filter((food) => !food.verified).map((food) => food.id).sort();
  assert.deepEqual(unverified, ["bread", "rice-noodle", "yogurt"]);
});

test("milk uses grams to match the 100 g source basis", () => {
  assert.equal(getFoodById("milk").unit, "g");
  assert.equal(getFoodById("rice").calories, 183);
});
