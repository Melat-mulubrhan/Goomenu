
export const pushWaiterEvent = (key, restaurantId, item) => {
  const fullKey = `${key}-${restaurantId}`;
  const existing = JSON.parse(localStorage.getItem(fullKey) || '[]');
  const updated = [item, ...existing];
  localStorage.setItem(fullKey, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
};

export const createWaiterCall = (restaurantId, table, type, waiterName) => {
  const call = {
    id: `CALL-${Date.now()}`,
    table,
    type,
    message: typeLabelShort(type),
    requestedAt: new Date().toISOString(),
    acceptedAt: null,
    completedAt: null,
    responseTime: null,
    waiter: null,
    handledBy: null,
    status: 'pending',
    createdBy: waiterName || null,
  };
  pushWaiterEvent('waiter-calls', restaurantId, call);
  return call;
};

export const acceptWaiterCall = (restaurantId, callId, waiterName) => {
  const key = `waiter-calls-${restaurantId}`;
  const calls = JSON.parse(localStorage.getItem(key) || '[]');
  const now = new Date();
  const updated = calls.map(c => {
    if (c.id !== callId) return c;
    const responseTime = Math.round((now - new Date(c.requestedAt || c.timestamp)) / 1000);
    return {
      ...c,
      status: 'accepted',
      acceptedAt: now.toISOString(),
      assignedAt: now.toISOString(),
      assignedTo: waiterName || c.waiter || 'Waiter',
      responseTime,
      waiter: waiterName || c.waiter,
      handledBy: waiterName || c.handledBy,
    };
  });
  localStorage.setItem(key, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
};

export const completeWaiterCall = (restaurantId, callId) => {
  const key = `waiter-calls-${restaurantId}`;
  const calls = JSON.parse(localStorage.getItem(key) || '[]');
  const updated = calls.map(c =>
    c.id === callId
      ? { ...c, status: 'completed', completedAt: new Date().toISOString() }
      : c
  );
  localStorage.setItem(key, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
};

export const sweepMissedCalls = (restaurantId, thresholdMs = 180000) => {
  const key = `waiter-calls-${restaurantId}`;
  const calls = JSON.parse(localStorage.getItem(key) || '[]');
  const now = Date.now();
  let changed = false;
  const updated = calls.map(c => {
    const req = c.requestedAt || c.timestamp;
    if (c.status === 'pending' && req && now - new Date(req).getTime() > thresholdMs) {
      changed = true;
      return { ...c, status: 'missed' };
    }
    return c;
  });
  if (changed) {
    localStorage.setItem(key, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  }
};

export const logWaiterOrder = (restaurantId, waiterName, orderId, table, status) => {
  const order = {
    id: `ORD-${Date.now()}`,
    orderId,
    table,
    waiter: waiterName,
    status,
    timestamp: new Date().toISOString(),
  };
  pushWaiterEvent('waiter-orders', restaurantId, order);
};

export const reportOrderProblem = (restaurantId, { orderNumber, table, issue, description, waiter }) => {
  const problem = {
    id: `PROB-${Date.now()}`,
    orderNumber, table, issue, description, waiter,
    reportedAt: new Date().toISOString(),
    status: 'open',
    resolvedAt: null,
  };
  pushWaiterEvent('order-problems', restaurantId, problem);
  return problem;
};

export const reportIncident = (restaurantId, { type, description, area, priority, waiter }) => {
  const incident = {
    id: `INC-${Date.now()}`,
    type, description, area, priority, waiter,
    reportedAt: new Date().toISOString(),
    status: 'open',
    resolvedAt: null,
  };
  pushWaiterEvent('incidents', restaurantId, incident);
  return incident;
};

const typeLabelShort = (t) => ({
  need_waiter: 'Customer needs assistance',
  bill: 'Request bill',
  water: 'Request water',
  service: 'Request service',
  other: 'Other request',
}[t] || 'Customer needs assistance');