import assert from "node:assert/strict";
import { ObjectId } from "mongodb";
import { describe, test } from "node:test";
import { buildMongoFilter } from "../../server/mongoDb.js";

describe("MongoDB identifier filters", () => {
  test("matches application ids stored as strings, ObjectIds, or Mongo _id values", () => {
    const filter = buildMongoFilter([["id", "65aabbccddeeff0011223344"]]);
    assert.deepEqual(filter, {
      $or: [
        { id: "65aabbccddeeff0011223344" },
        { id: new ObjectId("65aabbccddeeff0011223344") },
        { _id: "65aabbccddeeff0011223344" },
        { _id: new ObjectId("65aabbccddeeff0011223344") },
      ],
    });
  });

  test("matches numeric table ids when URL route parameters are strings", () => {
    assert.deepEqual(buildMongoFilter([["id", "12345"]]), {
      $or: [{ id: "12345" }, { id: 12345 }, { _id: "12345" }, { _id: 12345 }],
    });
  });

  test("uses the established restaurant_id field for menu and table isolation", () => {
    assert.deepEqual(buildMongoFilter([["restaurant_id", "restaurant-1"]]), {
      restaurant_id: "restaurant-1",
    });
  });

  test("matches null or missing fields for legacy compare-and-set filters", () => {
    assert.deepEqual(buildMongoFilter([["updated_at", null]]), { updated_at: null });
  });

  test("combines record identifiers with tenant filters instead of widening writes", () => {
    assert.deepEqual(buildMongoFilter([
      ["id", "shared-order-id"],
      ["restaurant_id", "restaurant-1"],
    ]), {
      $and: [
        { $or: [{ id: "shared-order-id" }, { _id: "shared-order-id" }] },
        { restaurant_id: "restaurant-1" },
      ],
    });
  });

  test("combines tenant and record identifiers for compound upsert conflicts", () => {
    assert.deepEqual(buildMongoFilter([
      ["restaurant_id", "restaurant-1"],
      ["id", "shared-record-id"],
    ]), {
      $and: [
        { restaurant_id: "restaurant-1" },
        { $or: [{ id: "shared-record-id" }, { _id: "shared-record-id" }] },
      ],
    });
  });
});
