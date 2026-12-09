import assert from "node:assert/strict";
import crypto from "node:crypto";
import { once } from "node:events";
import { after, test } from "node:test";
import { createMongoDb } from "../../server/mongoDb.js";

const mongoUri = process.env.MONGODB_TEST_URI?.trim();
const databaseName = process.env.MONGODB_TEST_DB_NAME?.trim();

if (!mongoUri) {
  throw new Error("MONGODB_TEST_URI is required; no MongoDB connection was attempted.");
}
if (!databaseName) {
  throw new Error("MONGODB_TEST_DB_NAME is required; no MongoDB connection was attempted.");
}
if (!/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
  throw new Error("MONGODB_TEST_URI must be a MongoDB connection URI; no connection was attempted.");
}
if (!/^menunova_test_[A-Za-z0-9_-]+$/.test(databaseName)) {
  throw new Error("MONGODB_TEST_DB_NAME must start with menunova_test_; no MongoDB connection was attempted.");
}

const environmentKeys = [
  "MONGODB_URI",
  "MONGODB_DB_NAME",
  "NODE_ENV",
  "RATE_LIMIT_DISABLED",
];
const previousEnvironment = new Map(
  environmentKeys.map((key) => [key, process.env[key]])
);

process.env.MONGODB_URI = mongoUri;
process.env.MONGODB_DB_NAME = databaseName;
process.env.NODE_ENV = "development";
process.env.RATE_LIMIT_DISABLED = "true";

let environmentRestored = false;
function restoreTestEnvironment() {
  if (environmentRestored) return;
  for (const [key, value] of previousEnvironment) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  environmentRestored = true;
}

const mongo = createMongoDb();

after(async () => {
  try {
    await mongo.close();
  } finally {
    restoreTestEnvironment();
  }
});

test("MongoDB integration persists application collections and enforces atomic idempotency", async () => {
  try {
    await mongo.connect();
  } catch {
    assert.fail("MongoDB test database connection failed; connection details were suppressed.");
  }

  const runId = crypto.randomUUID();
  const restaurantA = `mongo-test-a-${runId}`;
  const restaurantB = `mongo-test-b-${runId}`;
  const orderId = `mongo-shared-order-${runId}`;
  const inventoryId = `mongo-shared-inventory-${runId}`;
  const idempotentOrderId = `mongo-idempotent-order-${runId}`;
  const rateLimitKey = `mongo-rate-test-${runId}`;
  const rateLimitBucket = Math.floor(Date.now() / 60_000);
  const rateLimitDocumentId = crypto.createHash("sha256")
    .update(`${rateLimitKey}:${rateLimitBucket}`)
    .digest("hex");
  const seededRows = [
    ["restaurants", { id: restaurantA, name: "Mongo Test Restaurant", email: `${runId}@example.test` }],
    ["staff", { id: `staff-${runId}`, restaurant_id: restaurantA, role: "Waiter", pin_hash: "test-hash" }],
    ["attendance_records", { id: `attendance-${runId}`, restaurant_id: restaurantA, staff_id: `staff-${runId}`, date: "2099-01-01" }],
    ["orders_new", { id: orderId, restaurant_id: restaurantA, order_data: { status: "pending" } }],
    ["orders_new", { id: orderId, restaurant_id: restaurantB, order_data: { status: "pending" } }],
    ["inventory", { id: inventoryId, restaurant_id: restaurantA, name: "Restaurant A item" }],
    ["inventory", { id: inventoryId, restaurant_id: restaurantB, name: "Restaurant B item" }],
    ["payroll_entries", { id: `payroll-${runId}`, restaurant_id: restaurantA, employeeId: `staff-${runId}`, month: "2099-01" }],
    ["menus", { restaurant_id: restaurantA, foods: [{ id: `food-${runId}`, name: "Test Dish", price: 10 }] }],
  ];

  try {
    for (const [collection, row] of seededRows) {
      const { error } = await mongo.from(collection).insert(row);
      assert.equal(error, null, `insert to ${collection} failed`);
    }

    const persistedCollections = [
      ["restaurants", "id", restaurantA],
      ["staff", "id", `staff-${runId}`],
      ["attendance_records", "id", `attendance-${runId}`],
      ["payroll_entries", "id", `payroll-${runId}`],
    ];
    for (const [collection, field, value] of persistedCollections) {
      const { data, error } = await mongo.from(collection).select("*").eq(field, value).maybeSingle();
      assert.equal(error, null, `read from ${collection} failed`);
      assert.ok(data, `${collection} row did not persist`);
      assert.equal(String(data.restaurant_id || data.id), restaurantA);
    }

    const { data: menu, error: menuError } = await mongo.from("menus")
      .select("restaurant_id, foods")
      .eq("restaurant_id", restaurantA)
      .maybeSingle();
    assert.equal(menuError, null);
    assert.equal(menu.foods[0].name, "Test Dish");

    const isolatedOrder = await mongo.from("orders_new").select("id, restaurant_id")
      .eq("id", orderId)
      .eq("restaurant_id", restaurantA)
      .maybeSingle();
    assert.equal(isolatedOrder.error, null);
    assert.equal(isolatedOrder.data.restaurant_id, restaurantA);
    const { error: scopedUpdateError } = await mongo.from("orders_new")
      .update({ order_data: { status: "accepted" } })
      .eq("id", orderId)
      .eq("restaurant_id", restaurantA);
    assert.equal(scopedUpdateError, null);
    const otherTenantOrder = await mongo.from("orders_new").select("order_data")
      .eq("id", orderId)
      .eq("restaurant_id", restaurantB)
      .maybeSingle();
    assert.equal(otherTenantOrder.data.order_data.status, "pending");

    const { error: scopedUpsertError } = await mongo.from("inventory").upsert({
      id: inventoryId,
      restaurant_id: restaurantB,
      name: "Updated Restaurant B item",
    }, { onConflict: "restaurant_id,id" });
    assert.equal(scopedUpsertError, null);
    const inventoryRows = await mongo.from("inventory").select("restaurant_id, name").eq("id", inventoryId);
    assert.equal(inventoryRows.data.length, 2);
    assert.equal(
      inventoryRows.data.find((row) => row.restaurant_id === restaurantA).name,
      "Restaurant A item"
    );
    assert.equal(
      inventoryRows.data.find((row) => row.restaurant_id === restaurantB).name,
      "Updated Restaurant B item"
    );

    const simultaneousInserts = await Promise.all(Array.from({ length: 8 }, () =>
      mongo.from("orders_new").insert({
        _id: idempotentOrderId,
        id: `attempt-${crypto.randomUUID()}`,
        restaurant_id: restaurantA,
        order_data: { idempotency: runId },
      })
    ));
    assert.equal(simultaneousInserts.filter(({ error }) => error == null).length, 1);
    assert.equal(simultaneousInserts.filter(({ error }) => error?.code === 11000).length, 7);
    const idempotentRows = await mongo.from("orders_new").select("*").eq("_id", idempotentOrderId);
    assert.equal(idempotentRows.data.length, 1);

    const rateLimitResults = await Promise.all(Array.from({ length: 8 }, () =>
      mongo.consumeRateLimit(rateLimitKey, 5, 60_000)
    ));
    assert.equal(rateLimitResults.filter(Boolean).length, 5);
    assert.equal(rateLimitResults.filter((allowed) => !allowed).length, 3);
  } finally {
    for (const collection of [
      "restaurants",
      "staff",
      "attendance_records",
      "orders_new",
      "inventory",
      "payroll_entries",
      "menus",
      "rate_limits",
    ]) {
      const filters = collection === "orders_new"
        ? [["restaurant_id", restaurantA], ["restaurant_id", restaurantB], ["_id", idempotentOrderId]]
        : collection === "inventory"
          ? [["restaurant_id", restaurantA], ["restaurant_id", restaurantB]]
        : collection === "rate_limits"
          ? [["_id", rateLimitDocumentId]]
          : collection === "menus"
            ? [["restaurant_id", restaurantA]]
            : collection === "restaurants"
              ? [["id", restaurantA]]
              : [["restaurant_id", restaurantA]];
      for (const [field, value] of filters) {
        await mongo.from(collection).delete().eq(field, value);
      }
    }
  }
});

test("MongoDB-backed API registers a restaurant, persists it, and rejects duplicate email", async () => {
  const runId = crypto.randomUUID();
  const restaurantName = `Mongo Registration Test ${runId}`;
  const ownerName = `Mongo Test Owner ${runId}`;
  const email = `mongo-registration-${runId}@example.test`;
  const password = crypto.randomBytes(24).toString("base64url");
  let databaseModule;
  let apiServer;
  let cleanupIsSafe = false;
  let databaseConnected = false;
  let restaurantId;

  try {
    assert.equal(process.env.MONGODB_URI, mongoUri);
    assert.equal(process.env.MONGODB_DB_NAME, databaseName);

    const [{ createApp }, database] = await Promise.all([
      import("../../server/index.js"),
      import("../../server/db.js"),
    ]);
    databaseModule = database;
    assert.equal(databaseModule.useLocalDb, false, "API must use MongoDB, not the local test adapter.");

    await databaseModule.connectDatabase();
    databaseConnected = true;

    const { data: existingRows, error: existingError } = await databaseModule.db
      .from("restaurants")
      .select("id")
      .eq("email", email);
    assert.equal(existingError, null);
    assert.equal(existingRows.length, 0, "Generated test email must not already exist.");
    cleanupIsSafe = true;

    apiServer = createApp().listen(0, "127.0.0.1");
    await once(apiServer, "listening");
    const address = apiServer.address();
    assert.ok(address && typeof address === "object");
    const endpoint = `http://127.0.0.1:${address.port}/api/restaurants`;
    const registration = {
      name: restaurantName,
      owner: ownerName,
      email,
      password,
      serviceMode: "waiter",
    };

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(registration),
    });
    const responseBody = await response.json();
    assert.equal(response.status, 200, "Valid restaurant registration should succeed.");
    assert.equal(responseBody.success, true);
    assert.equal(responseBody.restaurant.email, email);
    assert.equal(responseBody.restaurant.name, restaurantName);
    assert.equal(typeof responseBody.token, "string");
    assert.ok(responseBody.restaurant.id);
    assert.equal("password" in responseBody.restaurant, false);
    restaurantId = String(responseBody.restaurant.id);

    const { data: persisted, error: persistenceError } = await databaseModule.db
      .from("restaurants")
      .select("id, name, owner, email")
      .eq("id", restaurantId)
      .eq("email", email)
      .maybeSingle();
    assert.equal(persistenceError, null);
    assert.ok(persisted, "Registered restaurant must persist in the test database.");
    assert.equal(persisted.name, restaurantName);
    assert.equal(persisted.owner, ownerName);

    const duplicateResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(registration),
    });
    const duplicateBody = await duplicateResponse.json();
    assert.equal(duplicateResponse.status, 409, "Duplicate registration should be rejected.");
    assert.equal(duplicateBody.success, false);

    const { data: matchingRows, error: duplicateCheckError } = await databaseModule.db
      .from("restaurants")
      .select("id, email")
      .eq("email", email);
    assert.equal(duplicateCheckError, null);
    assert.equal(matchingRows.length, 1, "Duplicate attempt must not create another restaurant.");
    assert.equal(String(matchingRows[0].id), restaurantId);
  } finally {
    try {
      if (apiServer?.listening) {
        await new Promise((resolve, reject) => {
          apiServer.close((error) => error ? reject(error) : resolve());
        });
      }
    } finally {
      try {
        if (databaseConnected && cleanupIsSafe) {
          const { data: createdRows, error: lookupError } = await databaseModule.db
            .from("restaurants")
            .select("id, email")
            .eq("email", email)
            .eq("name", restaurantName)
            .eq("owner", ownerName);
          assert.equal(lookupError, null, "Could not locate test restaurant for scoped cleanup.");

          const cleanupIds = new Set(createdRows.map((row) => String(row.id)));
          if (restaurantId) cleanupIds.add(restaurantId);
          for (const id of cleanupIds) {
            const { error } = await databaseModule.db
              .from("restaurants")
              .delete()
              .eq("id", id)
              .eq("email", email);
            assert.equal(error, null, "Could not clean up a test-created restaurant.");
          }

          const { data: remainingRows, error: cleanupCheckError } = await databaseModule.db
            .from("restaurants")
            .select("id")
            .eq("email", email)
            .eq("name", restaurantName)
            .eq("owner", ownerName);
          assert.equal(cleanupCheckError, null, "Could not verify test restaurant cleanup.");
          assert.equal(remainingRows.length, 0, "Test-created restaurant remained after cleanup.");
        }
      } finally {
        try {
          if (databaseConnected) await databaseModule.closeDatabase();
        } finally {
          restoreTestEnvironment();
        }
      }
    }
  }
});
