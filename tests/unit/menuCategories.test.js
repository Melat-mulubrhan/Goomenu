import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  collectMenuCategories,
  filterMenuItemsByCategory,
  UNCATEGORIZED_MENU_CATEGORY,
} from "../../src/lib/menuCategories.js";

describe("menu category helpers", () => {
  test("keeps empty categories and adds legacy and uncategorized item categories", () => {
    const categories = collectMenuCategories(
      ["Drinks", "Seasonal", "drinks", "Uncategorized"],
      [
        { category: "Mains" },
        { category: " " },
        { category: "Uncategorized" },
      ]
    );

    assert.deepEqual(categories, ["All", "Drinks", "Seasonal", "Mains", UNCATEGORIZED_MENU_CATEGORY]);
  });

  test("filters assigned and uncategorized foods without losing empty categories", () => {
    const foods = [
      { id: "drink", category: "Drinks" },
      { id: "legacy-case", category: "drinks" },
      { id: "legacy-empty" },
      { id: "legacy-label", category: "Uncategorized" },
    ];

    assert.deepEqual(filterMenuItemsByCategory(foods, "Drinks"), foods.slice(0, 2));
    assert.deepEqual(filterMenuItemsByCategory(foods, UNCATEGORIZED_MENU_CATEGORY), foods.slice(2));
    assert.deepEqual(filterMenuItemsByCategory(foods, "Seasonal"), []);
    assert.deepEqual(filterMenuItemsByCategory(foods, "All"), foods);
  });
});
