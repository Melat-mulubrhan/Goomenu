import { Router } from "express";
import { db } from "../db.js";
import { passwordMatches, readAuth, requireRestaurantAccess } from "../security.js";

const router = Router();
const RESERVED_CATEGORIES = new Set(["all", "uncategorized"]);
const MAX_CATEGORY_LENGTH = 80;

function categoryName(value) {
  if (typeof value !== "string") return "";
  const name = value.trim();
  if (!name || name.length > MAX_CATEGORY_LENGTH || RESERVED_CATEGORIES.has(name.toLowerCase())) return "";
  return name;
}

function menuCategories(menuRow) {
  const names = [];
  const seen = new Set();
  const add = (value) => {
    if (typeof value !== "string") return;
    const name = value.trim();
    if (!name || RESERVED_CATEGORIES.has(name.toLowerCase())) return;
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    names.push(name);
  };
  (Array.isArray(menuRow?.categories) ? menuRow.categories : []).forEach(add);
  (Array.isArray(menuRow?.foods) ? menuRow.foods : []).forEach((food) => add(food?.category));
  return names;
}

async function loadEditableMenu(restaurantId, res) {
  const { data: restaurant, error: restaurantError } = await db
    .from("restaurants")
    .select("id")
    .eq("id", restaurantId)
    .maybeSingle();
  if (restaurantError) {
    console.error("menu category restaurant lookup:", restaurantError);
    res.status(500).json({ success: false, message: "Restaurant could not be loaded." });
    return null;
  }
  if (!restaurant) {
    res.status(404).json({ success: false, message: "Restaurant not found." });
    return null;
  }

  const { data: menuRow, error } = await db
    .from("menus")
    .select("foods, categories, updated_at")
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (error) {
    console.error("menu category lookup:", error);
    res.status(500).json({ success: false, message: "Menu could not be loaded." });
    return null;
  }

  const foods = Array.isArray(menuRow?.foods) ? menuRow.foods : [];
  return { foods, categories: menuCategories({ ...menuRow, foods }) };
}

async function saveMenuState(restaurantId, foods, categories) {
  const now = new Date().toISOString();
  const { error } = await db
    .from("menus")
    .upsert({ restaurant_id: restaurantId, foods, categories, updated_at: now }, { onConflict: "restaurant_id" });
  if (error) throw error;
  return now;
}

router.get("/api/menu/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { data: restaurant, error: restaurantError } = await db
      .from("restaurants")
      .select("id, name, address, is_premium, status, service_mode")
      .eq("id", restaurantId)
      .maybeSingle();
    if (restaurantError) {
      console.error("menu read:", restaurantError);
      return res.status(500).json({ success: false, message: "Server error.", code: restaurantError.code });
    }
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });

    const { data: menuRow, error: menuError } = await db
      .from("menus")
      .select("foods, categories, updated_at")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();
    if (menuError) {
      console.error("menu read:", menuError);
      return res.status(500).json({ success: false, message: "Server error.", code: menuError.code });
    }

    let table = null;
    if (req.query.table != null) {
      const requestedTable = String(req.query.table).trim();
      if (!requestedTable || requestedTable.length > 128) {
        return res.status(400).json({ success: false, message: "Invalid table." });
      }
      const { data: tables, error: tableError } = await db.from("tables")
        .select("id, restaurant_id, restaurantId, table_number, tableNumber, name");
      if (tableError) {
        console.error("menu table validation:", tableError);
        return res.status(500).json({ success: false, message: "Server error." });
      }
      const matches = (tables || []).filter((candidate) =>
        String(candidate.restaurant_id ?? candidate.restaurantId) === String(restaurantId) &&
        [candidate.id, candidate._id, candidate.table_number, candidate.tableNumber, candidate.name]
          .some((value) => value != null && String(value) === requestedTable)
      );
      if (matches.length !== 1) {
        return res.status(matches.length ? 409 : 404).json({
          success: false,
          message: matches.length ? "This table link is ambiguous." : "Table not found for this restaurant.",
        });
      }
      const matchedTable = matches[0];
      table = {
        id: String(matchedTable.id ?? matchedTable._id),
        name: typeof matchedTable.name === "string" ? matchedTable.name : "",
        tableNumber: matchedTable.table_number ?? matchedTable.tableNumber ?? null,
      };
    }

    return res.json({
      success: true,
      restaurant: {
        ...restaurant,
        serviceMode: restaurant.service_mode || "waiter",
      },
      foods: Array.isArray(menuRow?.foods) ? menuRow.foods : [],
      categories: menuCategories(menuRow),
      ...(table ? { table } : {}),
      updated_at: menuRow?.updated_at || null,
    });
  } catch (err) {
    console.error("menu read:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/menu/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const body = req.body || {};
    const { password, foods } = body;
    const categoriesProvided = Object.prototype.hasOwnProperty.call(body, "categories");
    if (!Array.isArray(foods)) {
      return res.status(400).json({ success: false, message: "foods must be an array." });
    }
    if (categoriesProvided && !Array.isArray(body.categories)) {
      return res.status(400).json({ success: false, message: "categories must be an array." });
    }

    const { data: restaurant } = await db.from("restaurants").select("id, password").eq("id", restaurantId).maybeSingle();
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });

    const auth = readAuth(req);
    const ownsRestaurant = auth?.role === "admin" || (auth?.role === "owner" && String(auth.sub) === String(restaurantId));
    if (categoriesProvided && !ownsRestaurant) {
      return res.status(auth ? 403 : 401).json({ success: false, message: "You cannot change this restaurant's categories." });
    }
    if (!ownsRestaurant) {
      const ok = await passwordMatches(password, restaurant.password);
      if (!ok) return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const now = new Date().toISOString();
    const menuPatch = { restaurant_id: restaurantId, foods, updated_at: now };
    if (categoriesProvided) {
      const submittedCategories = [];
      const submittedCategoryKeys = new Set();
      for (const value of body.categories) {
        const name = categoryName(value);
        if (!name) {
          return res.status(400).json({ success: false, message: "Each category must have a valid name." });
        }
        const key = name.toLowerCase();
        if (submittedCategoryKeys.has(key)) {
          return res.status(400).json({ success: false, message: "Category names must be unique." });
        }
        submittedCategoryKeys.add(key);
        submittedCategories.push(name);
      }

      const { data: currentMenu, error: menuError } = await db
        .from("menus")
        .select("foods, categories")
        .eq("restaurant_id", restaurantId)
        .maybeSingle();
      if (menuError) throw menuError;
      menuPatch.categories = menuCategories({
        categories: [...menuCategories(currentMenu), ...submittedCategories],
        foods,
      });
    }
    const { error } = await db
      .from("menus")
      .upsert(menuPatch, { onConflict: "restaurant_id" });
    if (error) {
      console.error("menu write:", error);
      return res.status(500).json({ success: false, message: "Server error.", code: error.code });
    }
    return res.json({ success: true, updated_at: now });
  } catch (err) {
    console.error("menu write:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/menu/:restaurantId/categories", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const name = categoryName(req.body?.name);
    if (!name) {
      return res.status(400).json({ success: false, message: "Enter a category name of 1 to 80 characters." });
    }

    const current = await loadEditableMenu(restaurantId, res);
    if (!current) return;
    if (current.categories.some((category) => category.toLowerCase() === name.toLowerCase())) {
      return res.status(409).json({ success: false, message: "That category already exists." });
    }

    const categories = [...current.categories, name];
    const updatedAt = await saveMenuState(restaurantId, current.foods, categories);
    return res.status(201).json({ success: true, categories, foods: current.foods, updated_at: updatedAt });
  } catch (error) {
    console.error("menu category create:", error);
    return res.status(500).json({ success: false, message: "Category could not be created." });
  }
});

router.patch("/api/menu/:restaurantId/categories", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const oldName = typeof req.body?.oldName === "string" ? req.body.oldName.trim() : "";
    const name = categoryName(req.body?.name);
    if (!oldName || !name) {
      return res.status(400).json({ success: false, message: "Provide the current and new category names." });
    }

    const current = await loadEditableMenu(restaurantId, res);
    if (!current) return;
    const existingName = current.categories.find((category) => category.toLowerCase() === oldName.toLowerCase());
    if (!existingName) return res.status(404).json({ success: false, message: "Category not found." });
    if (current.categories.some((category) =>
      category.toLowerCase() === name.toLowerCase() &&
      category.toLowerCase() !== existingName.toLowerCase()
    )) {
      return res.status(409).json({ success: false, message: "That category already exists." });
    }

    const categories = current.categories.map((category) =>
      category.toLowerCase() === existingName.toLowerCase() ? name : category
    );
    const foods = current.foods.map((food) => {
      const itemCategory = typeof food?.category === "string" ? food.category.trim() : "";
      return itemCategory.toLowerCase() === existingName.toLowerCase()
        ? { ...food, category: name }
        : food;
    });
    const updatedAt = await saveMenuState(restaurantId, foods, categories);
    return res.json({ success: true, categories, foods, updated_at: updatedAt });
  } catch (error) {
    console.error("menu category rename:", error);
    return res.status(500).json({ success: false, message: "Category could not be renamed." });
  }
});

router.delete("/api/menu/:restaurantId/categories", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ success: false, message: "Provide a category name." });

    const current = await loadEditableMenu(restaurantId, res);
    if (!current) return;
    const existingName = current.categories.find((category) => category.toLowerCase() === name.toLowerCase());
    if (!existingName) return res.status(404).json({ success: false, message: "Category not found." });

    const categories = current.categories.filter(
      (category) => category.toLowerCase() !== existingName.toLowerCase()
    );
    const foods = current.foods.map((food) => {
      const itemCategory = typeof food?.category === "string" ? food.category.trim() : "";
      return itemCategory.toLowerCase() === existingName.toLowerCase()
        ? { ...food, category: "" }
        : food;
    });
    const updatedAt = await saveMenuState(restaurantId, foods, categories);
    return res.json({ success: true, categories, foods, updated_at: updatedAt });
  } catch (error) {
    console.error("menu category delete:", error);
    return res.status(500).json({ success: false, message: "Category could not be deleted." });
  }
});

export default router;
