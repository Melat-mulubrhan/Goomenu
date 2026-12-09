export const ALL_MENU_CATEGORIES = "All";
export const UNCATEGORIZED_MENU_CATEGORY = "Uncategorized";

export function getMenuItemCategory(value) {
  const category = typeof value === "string" ? value.trim() : "";
  return !category || category.toLowerCase() === UNCATEGORIZED_MENU_CATEGORY.toLowerCase()
    ? UNCATEGORIZED_MENU_CATEGORY
    : category;
}

export function collectMenuCategories(categories, foods) {
  const names = [];
  const seen = new Set();
  const addCategory = (value) => {
    const category = typeof value === "string" ? value.trim() : "";
    if (!category || category.toLowerCase() === ALL_MENU_CATEGORIES.toLowerCase() ||
        category.toLowerCase() === UNCATEGORIZED_MENU_CATEGORY.toLowerCase()) {
      return;
    }
    const key = category.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    names.push(category);
  };

  (Array.isArray(categories) ? categories : []).forEach(addCategory);
  const menuFoods = Array.isArray(foods) ? foods : [];
  menuFoods.forEach((food) => addCategory(food?.category));
  if (menuFoods.some((food) => getMenuItemCategory(food?.category) === UNCATEGORIZED_MENU_CATEGORY)) {
    names.push(UNCATEGORIZED_MENU_CATEGORY);
  }

  return [ALL_MENU_CATEGORIES, ...names];
}

export function filterMenuItemsByCategory(foods, selectedCategory) {
  const menuFoods = Array.isArray(foods) ? foods : [];
  if (selectedCategory === ALL_MENU_CATEGORIES) return menuFoods;
  const selected = String(selectedCategory || "").trim().toLowerCase();
  return menuFoods.filter(
    (food) => getMenuItemCategory(food?.category).toLowerCase() === selected
  );
}
