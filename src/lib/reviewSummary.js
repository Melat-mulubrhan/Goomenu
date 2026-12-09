export function normalizeCustomerReviews(data, restaurantId) {
  if (!Array.isArray(data)) return [];

  return data
    .filter((review) =>
      String(review.restaurantId ?? review.restaurant_id) === String(restaurantId)
    )
    .map((review) => ({
      ...review,
      id: String(review.id ?? review._id ?? ""),
      restaurantId: String(review.restaurantId ?? review.restaurant_id),
      restaurantName: review.restaurantName ?? review.restaurant_name ?? "",
      rating: Number(review.rating),
      message: String(review.message ?? review.comment ?? ""),
      timestamp: review.createdAt ?? review.timestamp ?? review.created_at ?? null,
      tableNumber: review.tableNumber ?? review.table_number ?? review.table ?? null,
      customerName: review.customerName ?? review.customer_name ?? "Customer",
      serviceMode: review.serviceMode ?? review.service_mode ?? "waiter",
    }))
    .filter((review) =>
      review.id && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
    );
}

export function summarizeReviews(reviews) {
  const validReviews = Array.isArray(reviews)
    ? reviews.filter((review) =>
      Number.isInteger(Number(review.rating)) && Number(review.rating) >= 1 && Number(review.rating) <= 5
    )
    : [];
  const totalRating = validReviews.reduce((sum, review) => sum + Number(review.rating), 0);

  return {
    reviewCount: validReviews.length,
    averageRating: validReviews.length ? totalRating / validReviews.length : 0,
  };
}
