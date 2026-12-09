import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { normalizeCustomerReviews, summarizeReviews } from "../../src/lib/reviewSummary.js";

describe("customer review summaries", () => {
  test("normalizes legacy review fields and scopes reviews to the requested restaurant", () => {
    const reviews = normalizeCustomerReviews([
      { id: "a", restaurant_id: "restaurant-a", rating: "5", comment: "Great", created_at: "2026-01-01" },
      { _id: "b", restaurantId: "restaurant-a", rating: 3, message: "Good" },
      { id: "foreign", restaurantId: "restaurant-b", rating: 1 },
      { id: "invalid", restaurantId: "restaurant-a", rating: 6 },
    ], "restaurant-a");

    assert.equal(reviews.length, 2);
    assert.equal(reviews[0].message, "Great");
    assert.equal(reviews[0].timestamp, "2026-01-01");
    assert.deepEqual(summarizeReviews(reviews), { reviewCount: 2, averageRating: 4 });
    assert.deepEqual(summarizeReviews(reviews.slice(1)), { reviewCount: 1, averageRating: 3 });
  });

  test("returns an exact zero summary for an empty or invalid review list", () => {
    assert.deepEqual(summarizeReviews([]), { reviewCount: 0, averageRating: 0 });
    assert.deepEqual(summarizeReviews([{ rating: 0 }, { rating: "not-a-rating" }]), {
      reviewCount: 0,
      averageRating: 0,
    });
  });
});
