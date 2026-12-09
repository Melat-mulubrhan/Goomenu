const CATEGORY_NAMES = ["Mains", "Starters", "Drinks", "Desserts"];

function amountOf(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function validDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function categoryName(value) {
  const category = String(value || "").trim().toLowerCase();
  if (category.includes("starter") || category.includes("appetizer") || category.includes("soup") || category.includes("salad")) {
    return "Starters";
  }
  if (category.includes("drink") || category.includes("beverage") || category.includes("juice") || category.includes("soda") || category.includes("coffee")) {
    return "Drinks";
  }
  if (category.includes("dessert") || category.includes("sweet") || category.includes("cake") || category.includes("ice cream") || category.includes("pudding")) {
    return "Desserts";
  }
  return "Mains";
}

export function getConfirmedPaymentDetails(order) {
  const payment = order?.payment || {};
  const status = String(payment.status || order?.paymentStatus || "").trim().toLowerCase();
  const confirmed = ["paid", "confirmed", "refunded"].includes(status);
  const amount = amountOf(payment.amount ?? order?.total ?? order?.totalPrice ?? order?.price);
  const refundedAmount = Math.min(amount, amountOf(payment.refundedAmount ?? payment.refunded_amount));
  const commission = payment.commission || {};
  const commissionAmount = amountOf(commission.netAmount ?? commission.net_amount ?? commission.amount);
  const date = validDate(
    payment.confirmedAt ||
    payment.confirmed_at ||
    order?.confirmedAt ||
    order?.confirmed_at ||
    order?.created_at ||
    order?.createdAt ||
    order?.timestamp
  );
  return {
    confirmed,
    status,
    amount: confirmed ? Math.max(0, amount - refundedAmount) : 0,
    grossAmount: amount,
    pendingAmount: status === "pending" ? amount : 0,
    commissionAmount: confirmed ? commissionAmount : 0,
    date,
  };
}

export function buildOwnerDashboardStats(orders, { now = new Date() } = {}) {
  const orderList = Array.isArray(orders) ? orders : [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 6);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const currentDate = dateKey(today);
  const weeklyPayments = new Set();
  const dailyMap = new Map();
  const foodCounts = new Map();
  const categoryRevenue = new Map(CATEGORY_NAMES.map((name) => [name, 0]));
  const hourCounts = new Map();
  let todayRevenue = 0;
  let weekRevenue = 0;
  let monthRevenue = 0;
  let confirmedPaymentAmount = 0;
  let confirmedPaymentCount = 0;
  let pendingPaymentAmount = 0;
  let pendingPaymentCount = 0;
  let commissionAmount = 0;
  let todayOrders = 0;
  let completedOrders = 0;
  let pendingOrders = 0;

  orderList.forEach((order) => {
    const status = String(order?.status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
    const createdAt = validDate(order?.created_at || order?.createdAt || order?.timestamp);
    if (createdAt) {
      const createdDate = dateKey(createdAt);
      if (createdDate === currentDate) todayOrders += 1;
      const hour = createdAt.getHours();
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    }

    if (["completed", "collected"].includes(status)) completedOrders += 1;
    if (["pending", "accepted", "preparing", "ready", "ready_for_collection"].includes(status)) {
      pendingOrders += 1;
    }

    if (status !== "cancelled") {
      const items = Array.isArray(order?.items) ? order.items : [];
      items.forEach((item) => {
        const name = String(item?.name || "").trim();
        if (!name) return;
        const quantityValue = Number(item.quantity ?? item.qty ?? 1);
        const quantity = Number.isFinite(quantityValue) && quantityValue > 0 ? quantityValue : 1;
        foodCounts.set(name, (foodCounts.get(name) || 0) + quantity);
      });
    }

    const payment = getConfirmedPaymentDetails(order);
    if (payment.status === "pending") {
      pendingPaymentCount += 1;
      pendingPaymentAmount += payment.pendingAmount;
    }
    if (!payment.confirmed || !payment.date) return;

    confirmedPaymentCount += 1;
    confirmedPaymentAmount += payment.amount;
    commissionAmount += payment.commissionAmount;
    const paymentDate = payment.date;
    const paymentDay = dateKey(paymentDate);
    if (paymentDay === currentDate) todayRevenue += payment.amount;
    if (paymentDate >= weekStart && paymentDate <= now) {
      weekRevenue += payment.amount;
      weeklyPayments.add(String(order.id));
      dailyMap.set(paymentDay, (dailyMap.get(paymentDay) || 0) + payment.amount);
    }
    if (paymentDate >= monthStart && paymentDate <= now) monthRevenue += payment.amount;

    const items = Array.isArray(order?.items) ? order.items : [];
    const pricedItems = items.map((item) => {
      const quantity = Number(item.quantity ?? item.qty ?? 1);
      const itemAmount = amountOf(item.price) * (Number.isFinite(quantity) && quantity > 0 ? quantity : 1);
      return { itemAmount, category: categoryName(item.category || order.category) };
    });
    const pricedTotal = pricedItems.reduce((sum, item) => sum + item.itemAmount, 0);
    if (pricedTotal > 0) {
      pricedItems.forEach((item) => {
        categoryRevenue.set(
          item.category,
          categoryRevenue.get(item.category) + payment.amount * item.itemAmount / pricedTotal
        );
      });
    } else {
      const fallbackCategory = categoryName(order.category || items[0]?.category);
      categoryRevenue.set(fallbackCategory, categoryRevenue.get(fallbackCategory) + payment.amount);
    }
  });

  const dailyRevenue = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(day.getDate() - offset);
    const key = dateKey(day);
    dailyRevenue.push({
      day: day.toLocaleDateString(undefined, { weekday: "short" }),
      date: key,
      revenue: dailyMap.get(key) || 0,
    });
  }

  const busiestHour = [...hourCounts.entries()].sort((left, right) => right[1] - left[1])[0];
  const hourLabel = busiestHour
    ? new Date(2000, 0, 1, busiestHour[0]).toLocaleTimeString(undefined, { hour: "numeric", hour12: true })
    : "No orders yet";
  const mostOrdered = [...foodCounts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  return {
    todayRevenue,
    weekRevenue,
    monthRevenue,
    todayOrders,
    totalOrders: orderList.length,
    completedOrders,
    pendingOrders,
    confirmedPaymentAmount,
    confirmedPaymentCount,
    pendingPaymentAmount,
    pendingPaymentCount,
    commissionAmount,
    avgOrderValue: weeklyPayments.size ? weekRevenue / weeklyPayments.size : 0,
    mostOrdered,
    busyHour: hourLabel,
    busyHourOrders: busiestHour?.[1] || 0,
    dailyRevenue,
    revenueByDay: dailyRevenue,
    salesByCategory: [...categoryRevenue.entries()].map(([name, value]) => ({ name, value })),
  };
}

export function buildConfirmedRevenueReport(orders, startDate, endDate) {
  const start = validDate(`${startDate}T00:00:00`);
  const end = validDate(`${endDate}T23:59:59.999`);
  if (!start || !end || start > end) return [];
  const byDay = new Map();

  (Array.isArray(orders) ? orders : []).forEach((order) => {
    const payment = getConfirmedPaymentDetails(order);
    if (!payment.confirmed || !payment.date || payment.date < start || payment.date > end) return;
    const key = dateKey(payment.date);
    let daily = byDay.get(key);
    if (!daily) {
      daily = {
        date: key,
        day: payment.date.toLocaleDateString(undefined, { weekday: "long" }),
        revenue: 0,
        orders: 0,
        items: [],
        hourCounts: new Map(),
        foodCounts: new Map(),
      };
      byDay.set(key, daily);
    }
    daily.revenue += payment.amount;
    daily.orders += 1;
    const createdAt = validDate(order.created_at || order.createdAt || order.timestamp);
    if (createdAt) {
      const hour = createdAt.getHours();
      daily.hourCounts.set(hour, (daily.hourCounts.get(hour) || 0) + 1);
    }
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const name = String(item.name || "Unknown");
      const quantityValue = Number(item.quantity ?? item.qty ?? 1);
      const quantity = Number.isFinite(quantityValue) && quantityValue > 0 ? quantityValue : 1;
      daily.foodCounts.set(name, (daily.foodCounts.get(name) || 0) + quantity);
      for (let index = 0; index < quantity; index += 1) daily.items.push(name);
    });
  });

  return [...byDay.values()].sort((left, right) => left.date.localeCompare(right.date)).map((daily) => {
    const busiest = [...daily.hourCounts.entries()].sort((left, right) => right[1] - left[1])[0];
    const topFood = [...daily.foodCounts.entries()].sort((left, right) => right[1] - left[1])[0];
    const hourLabel = busiest
      ? new Date(2000, 0, 1, busiest[0]).toLocaleTimeString(undefined, { hour: "numeric", hour12: true })
      : "No orders";
    return {
      ...daily,
      hourCounts: Object.fromEntries(daily.hourCounts),
      foodCounts: Object.fromEntries(daily.foodCounts),
      busiestHour: hourLabel,
      busiestHourOrders: busiest?.[1] || 0,
      mostOrderedFood: topFood?.[0] || "No orders",
      mostOrderedFoodCount: topFood?.[1] || 0,
      foodList: [...daily.foodCounts.entries()].map(([name, count]) => `${name} x${count}`).join(", ") || "-",
    };
  });
}
