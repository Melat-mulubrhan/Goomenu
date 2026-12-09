import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menunova-unit-"));
process.env.LOCAL_DB_PATH = path.join(dir, "db.json");

const { createLocalDb } = await import("../../server/localDb.js");
const db = createLocalDb();

describe("local database", { concurrency: 1 }, () => {
  test("seeds an admin and hides the password hash unless requested", async () => {
    const hidden = await db.from("admins").select("id, email").eq("email", "melhadiya10@gmail.com").maybeSingle();
    assert.equal(hidden.error, null);
    assert.equal(hidden.data.email, "melhadiya10@gmail.com");
    assert.equal(hidden.data.password_hash, undefined);

    const shown = await db.from("admins").select("password_hash").eq("email", "melhadiya10@gmail.com").maybeSingle();
    assert.match(shown.data.password_hash, /^\$2/);

    const demoRestaurant = await db.from("restaurants").select("pin")
      .eq("id", "11111111-1111-4111-8111-111111111111").maybeSingle();
    assert.match(demoRestaurant.data.pin, /^\$2[aby]\$/);
  });

  test("inserts, filters, updates, and deletes a row", async () => {
    const inserted = await db.from("reviews").insert({ restaurantId: "unit-1", comment: "fresh" }).select("id, comment").single();
    assert.equal(inserted.error, null);
    assert.equal(inserted.data.comment, "fresh");

    const found = await db.from("reviews").select("comment").eq("restaurantId", "unit-1");
    assert.equal(found.data.length, 1);

    const updated = await db.from("reviews").update({ comment: "edited" }).eq("id", inserted.data.id).select("comment").single();
    assert.equal(updated.data.comment, "edited");

    await db.from("reviews").delete().eq("id", inserted.data.id);
    const gone = await db.from("reviews").select("id").eq("id", inserted.data.id).maybeSingle();
    assert.equal(gone.data, null);
  });

  test("is null filters match absent legacy fields", async () => {
    const inserted = await db.from("orders_new").insert({
      id: "legacy-order-without-version",
      restaurant_id: "unit-legacy-restaurant",
      order_data: { status: "assigned" },
    }).select("*").single();

    const legacy = await db.from("orders_new").select("*")
      .eq("id", "legacy-order-without-version")
      .is("updated_at", null)
      .maybeSingle();
    assert.equal(legacy.data.id, inserted.data.id);

    const changed = await db.from("orders_new").update({ updated_at: "legacy-version-1" })
      .eq("id", "legacy-order-without-version")
      .is("updated_at", null)
      .select("updated_at")
      .single();
    assert.equal(changed.data.updated_at, "legacy-version-1");

    const stale = await db.from("orders_new").update({ updated_at: "legacy-version-2" })
      .eq("id", "legacy-order-without-version")
      .is("updated_at", null)
      .select("id")
      .single();
    assert.equal(stale.error.code, "PGRST116");
  });

  test("upserts on the conflict column", async () => {
    await db.from("menus").upsert(
      { restaurant_id: "unit-menu", foods: [{ name: "Tea" }] },
      { onConflict: "restaurant_id" }
    );
    await db.from("menus").upsert(
      { restaurant_id: "unit-menu", foods: [{ name: "Coffee" }] },
      { onConflict: "restaurant_id" }
    );
    const rows = await db.from("menus").select("foods").eq("restaurant_id", "unit-menu");
    assert.equal(rows.data.length, 1);
    assert.equal(rows.data[0].foods[0].name, "Coffee");
  });

  test("upserts on a compound tenant and record key", async () => {
    await db.from("inventory").upsert(
      { restaurant_id: "unit-restaurant-a", id: "shared-item", name: "Restaurant A item" },
      { onConflict: "restaurant_id,id" }
    );
    await db.from("inventory").upsert(
      { restaurant_id: "unit-restaurant-b", id: "shared-item", name: "Restaurant B item" },
      { onConflict: "restaurant_id,id" }
    );
    await db.from("inventory").upsert(
      { restaurant_id: "unit-restaurant-b", id: "shared-item", name: "Updated Restaurant B item" },
      { onConflict: "restaurant_id,id" }
    );

    const rows = await db.from("inventory").select("*").eq("id", "shared-item");
    assert.equal(rows.data.length, 2);
    assert.equal(
      rows.data.find((row) => row.restaurant_id === "unit-restaurant-a").name,
      "Restaurant A item"
    );
    assert.equal(
      rows.data.find((row) => row.restaurant_id === "unit-restaurant-b").name,
      "Updated Restaurant B item"
    );
  });
});
