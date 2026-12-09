 import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { useNotifications } from '../context/useNotifications';
import { BACKEND, authHeaders } from '../lib/config';
 import {
   getWaiterOrderStatusNotification,
   normalizeOrderStatus,
 } from '../utils/orderStatus';
import {
  acceptWaiterCall,
  completeWaiterCall,
  sweepMissedCalls,
  logWaiterOrder,
  reportIncident,
} from '../utils/waiterEvents';

const CURRENCY = "ETB";
const LOCAL_AUTH_BYPASS = import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === "true";

export default function WaiterDashboard() {
  const { restaurantId, waiterId } = useParams();
  const navigate = useNavigate();

  const { sendNotification, playSound, soundEnabled, toggleSound, stopAllSounds } = useNotifications();

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [updatingOrders, setUpdatingOrders] = useState({});
  const [restaurant, setRestaurant] = useState(null);
  const [waiter, setWaiter] = useState(null);
  const [allWaiters, setAllWaiters] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeCalls, setActiveCalls] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem("menuNova_waiterTheme") !== "light");
  const [isOnline, setIsOnline] = useState(true);
  const [activeTab, setActiveTab] = useState('calls');
  const [ringing, setRinging] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [, setSelectedWaiter] = useState(null);
  const [showWaiterSelector, setShowWaiterSelector] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [toastNotifications, setToastNotifications] = useState([]);

  // Incident modal only (Order Problem removed)
  const [incidentModal, setIncidentModal] = useState(false);
  const [incidentForm, setIncidentForm] = useState({ type: '', area: '', description: '', priority: 'normal' });

  const previousOrderIds = useRef(new Set());
  const previousCallIds = useRef(new Set());
  const intervalRef = useRef(null);
  const ringIntervalRef = useRef(null);
  const audioRef = useRef(null);
  const orderAudioRef = useRef(null);
  const isAcceptingRef = useRef(false);
  const processedCallIds = useRef(new Set());
  const processedOrderIds = useRef(new Set());
  const processedOrderStatuses = useRef(new Map());
  const backendInitialized = useRef(false);
  const processingOrderIds = useRef(new Set());
  const backendSyncInFlight = useRef(false);
  const dashboardActionsRef = useRef(null);
  const stopAllSoundsRef = useRef(stopAllSounds);
  const notificationSequenceRef = useRef(0);
  const nextNotificationId = () => {
    notificationSequenceRef.current += 1;
    return `${waiterId || "waiter"}-${notificationSequenceRef.current}`;
  };
  const hasAuthToken = () => Boolean(
    sessionStorage.getItem("authToken") ||
    localStorage.getItem("authToken") ||
    LOCAL_AUTH_BYPASS
  );

  const loadPublicWaiters = async () => {
    if (!restaurantId) return;
    try {
      const [restaurantResponse, staffResponse] = await Promise.all([
        fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`),
        fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`),
      ]);
      if (!restaurantResponse.ok || !staffResponse.ok) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }
      const restaurantData = await restaurantResponse.json();
      const staffData = await staffResponse.json();
      if (!staffData.success || !Array.isArray(staffData.staff)) {
        throw new Error(staffData.message || 'Staff list could not be loaded.');
      }
      const waiters = staffData.staff.filter((member) =>
        String(member.role || "").trim().toLowerCase() === "waiter"
      );
      setRestaurant(restaurantData);
      setAllWaiters(waiters);
      setShowWaiterSelector(true);
      setLoading(false);
    } catch (err) {
      console.error("Public waiter list load failed:", err);
      setAccessDenied(true);
      setLoading(false);
    }
  };

  useEffect(() => {
    if ("Notification" in window) Notification.requestPermission();
  }, []);

  useEffect(() => {
    stopAllSoundsRef.current = stopAllSounds;
  }, [stopAllSounds]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      if (ringIntervalRef.current) { clearInterval(ringIntervalRef.current); ringIntervalRef.current = null; }
      stopAllSoundsRef.current();
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
      if (orderAudioRef.current) { orderAudioRef.current.pause(); orderAudioRef.current = null; }
    };
  }, []);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css";
    document.head.appendChild(link);

    let active = true;
    const initializeTimeout = window.setTimeout(() => {
      if (!active) return;
      const actions = dashboardActionsRef.current;
      if (!actions) return;
      if (hasAuthToken()) {
        actions.loadData();
        void actions.loadBackendData();
      } else {
        void actions.loadPublicWaiters();
      }
    }, 0);
    intervalRef.current = setInterval(() => {
      dashboardActionsRef.current?.checkForUpdates();
    }, 2000);

    return () => {
      active = false;
      clearTimeout(initializeTimeout);
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      if (ringIntervalRef.current) { clearInterval(ringIntervalRef.current); ringIntervalRef.current = null; }
      document.head.removeChild(link);
      stopAllSoundsRef.current();
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
      if (orderAudioRef.current) { orderAudioRef.current.pause(); orderAudioRef.current = null; }
    };
  }, [restaurantId, waiterId]);

  useEffect(() => {
    if (!restaurantId) return;
    const iv = setInterval(() => sweepMissedCalls(restaurantId), 60000);
    return () => clearInterval(iv);
  }, [restaurantId]);

  const loadData = () => {
    setLoading(true);
    if (waiterId) {
      setWaiter(null);
    } else {
      setShowWaiterSelector(true);
      setWaiter(null);
    }

    setOrders([]);
    previousOrderIds.current.clear();
    processedOrderIds.current.clear();
    processedOrderStatuses.current.clear();
    backendInitialized.current = false;

    const calls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || "[]");
    setActiveCalls(calls);
    processedCallIds.current.clear();
    previousCallIds.current.clear();
    calls.forEach(call => {
      previousCallIds.current.add(String(call.id));
      if (call.status === 'pending') processedCallIds.current.add(String(call.id));
    });

    const pending = calls.filter(c => c.status === 'pending');
    if (pending.length > 0) {
      setRinging(true);
      startRinging();
      pending.forEach(call => { showCallNotification(call); showToastNotification(call); });
    } else {
      setRinging(false);
      stopRinging();
      setToastNotifications([]);
    }

    const allNotifs = JSON.parse(localStorage.getItem(`waiter-notifications-${restaurantId}`) || "[]");
    const waiterNotifs = allNotifs.filter(n => n.waiterId === waiterId || n.waiterId === "all");
    setNotifications(waiterNotifs);
    setUnreadCount(waiterNotifs.filter(n => !n.read).length);
  };

  const loadBackendData = async () => {
    if (!restaurantId || !hasAuthToken()) {
      setAccessDenied(true);
      setLoading(false);
      return false;
    }
    if (backendSyncInFlight.current) return false;
    backendSyncInFlight.current = true;
    try {
      const [restaurantResponse, callsResponse, ordersResponse, staffResponse] = await Promise.all([
        fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() }),
        fetch(`${BACKEND}/api/waiter-calls/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() }),
        fetch(`${BACKEND}/api/orders/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() }),
        fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`, { headers: authHeaders() }),
      ]);
      if (!restaurantResponse.ok || !callsResponse.ok || !ordersResponse.ok || !staffResponse.ok) {
        const failedResponse = [restaurantResponse, callsResponse, ordersResponse, staffResponse]
          .find((response) => !response.ok);
        if (failedResponse?.status === 401 || failedResponse?.status === 403) {
          setAccessDenied(true);
          setOrderError("Your staff session is not authorized for this restaurant.");
        } else {
          setOrderError("Orders could not be refreshed. Check your connection and try again.");
        }
        setIsOnline(false);
        setLoading(false);
        return false;
      }
      const restaurantData = await restaurantResponse.json();
      const callsData = await callsResponse.json();
      const ordersData = await ordersResponse.json();
      const staffData = await staffResponse.json();
      const staffMembers = Array.isArray(staffData) ? staffData : staffData?.staff;
      const waiters = (Array.isArray(staffMembers) ? staffMembers : []).filter((member) =>
        String(member.role || "").trim().toLowerCase() === "waiter"
      );
      setRestaurant(restaurantData);
      setAllWaiters(waiters);
      if (waiterId) {
        const backendWaiter = waiters.find((member) => String(member.id) === String(waiterId));
        if (backendWaiter) {
          setWaiter(backendWaiter);
          setSelectedWaiter(backendWaiter);
          setShowWaiterSelector(false);
        }
      }
      const calls = (Array.isArray(callsData) ? callsData : []).map((call) => ({
        ...call,
        table: call.table ?? call.table_number,
        requestedAt: call.requestedAt || call.created_at,
        status: call.status === "assigned" ? "accepted" : call.status === "resolved" ? "completed" : call.status,
      }));
      if (!backendInitialized.current) {
        calls.forEach((call) => {
          previousCallIds.current.add(String(call.id));
          if (call.status === "pending") processedCallIds.current.add(String(call.id));
        });
        (Array.isArray(ordersData) ? ordersData : []).forEach((order) => {
          const orderId = String(order.id);
          previousOrderIds.current.add(orderId);
          processedOrderIds.current.add(orderId);
          processedOrderStatuses.current.set(orderId, normalizeOrderStatus(order.status));
        });
        backendInitialized.current = true;
      } else {
        calls
          .filter((call) => call.status === "pending" && !processedCallIds.current.has(String(call.id)))
          .forEach((call) => {
            processedCallIds.current.add(String(call.id));
            showCallNotification(call);
            showToastNotification(call);
          });
        (Array.isArray(ordersData) ? ordersData : []).forEach((order) => {
          const orderId = String(order.id);
          const currentStatus = normalizeOrderStatus(order.status);
          const previousStatus = processedOrderStatuses.current.get(orderId);
          if (
            currentStatus === "pending" &&
            order.waiterAccess?.canManage === true &&
            !processedOrderIds.current.has(orderId)
          ) {
            showOrderNotification(order);
          }
          if (
            order.waiterAccess?.canManage === true &&
            getWaiterOrderStatusNotification(previousStatus, currentStatus) === "ready"
          ) {
            showOrderReadyNotification(order);
          }
          processedOrderIds.current.add(orderId);
          processedOrderStatuses.current.set(orderId, currentStatus);
        });
      }
      setActiveCalls(calls);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setIsOnline(true);
      setLoading(false);
      return true;
    } catch (err) {
      console.error("Waiter backend sync failed:", err);
      setIsOnline(false);
      setOrderError(err.message || "Orders could not be refreshed. Check your connection and try again.");
      setLoading(false);
      return false;
    } finally {
      backendSyncInFlight.current = false;
    }
  };

  const showToastNotification = (call) => {
    const existing = toastNotifications.find(t => t.callId === call.id);
    if (existing) return;
    const toast = {
      id: nextNotificationId(),
      type: 'call',
      title: <><i className="bi bi-bell-fill"></i> New Call from Table {call.table}</>,
      message: `Table ${call.table} needs assistance! ${call.message || 'Customer is waiting for service.'}`,
      callId: call.id,
      table: call.table,
      timestamp: new Date().toLocaleTimeString(),
    };
    setToastNotifications(prev => [toast, ...prev]);
    setTimeout(() => setToastNotifications(prev => prev.filter(t => t.id !== toast.id)), 30000);
  };

  const dismissToast = (toastId) => setToastNotifications(prev => prev.filter(t => t.id !== toastId));

  const acceptCallFromToast = (callId, toastId) => { acceptCallHandler(callId); dismissToast(toastId); };

  const selectWaiter = (waiter) => {
    setSelectedWaiter(waiter);
    setWaiter(waiter);
    setShowWaiterSelector(false);
    navigate(`/waiter/${restaurantId}/${waiter.id}`);
    loadData();
    loadBackendData();
  };

  const startRinging = () => {
    if (ringIntervalRef.current) { clearInterval(ringIntervalRef.current); ringIntervalRef.current = null; }
    playRingSound();
    ringIntervalRef.current = setInterval(() => {
      if (isAcceptingRef.current) { stopRinging(); return; }
      const calls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || "[]");
      const pending = calls.filter(c => c.status === 'pending');
      if (pending.length === 0) { setRinging(false); stopRinging(); setToastNotifications([]); return; }
      if (!isAcceptingRef.current && pending.length > 0) playRingSound();
    }, 3000);
  };

  const stopRinging = () => {
    if (ringIntervalRef.current) { clearInterval(ringIntervalRef.current); ringIntervalRef.current = null; }
    stopAllSounds();
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    setRinging(false);
  };

  const playRingSound = () => {
    if (isAcceptingRef.current) return;
    try {
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
      const now = audioCtx.currentTime;
      gainNode.gain.setValueAtTime(0.4, now);
      gainNode.gain.setValueAtTime(0, now + 0.3);
      gainNode.gain.setValueAtTime(0.4, now + 0.5);
      gainNode.gain.setValueAtTime(0, now + 0.8);
      gainNode.gain.setValueAtTime(0.4, now + 1.0);
      gainNode.gain.setValueAtTime(0, now + 1.3);
      oscillator.start(now);
      oscillator.stop(now + 1.5);
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoAAACBhYqFh4qJhY6HhYaRi4aGk4mIh5mJiZqNjZmVl5uam6Scn6CjpqKloqyppayqrqevs7Cxs7O1tLa6t7u8vL/Ev8XEyMbJzcnMys7N0NLO09TX1djW2djb3dre3+Dg4uLk5ubm5+ro6ujr7O3u7/Hx8/T19Pf4+Pn7+/3+/gAA');
        audio.volume = 0.5; audio.play().catch(() => {}); audioRef.current = audio;
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
    } catch { try { playSound('call'); } catch (e2) { console.warn('Waiter notification/audio operation failed:', e2); } }
  };

  const playOrderSound = () => {
    try {
      if (orderAudioRef.current) { orderAudioRef.current.pause(); orderAudioRef.current = null; }
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const frequencies = [1200, 1500, 1800, 900];
      frequencies.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        const volume = index === 0 ? 0.35 : index === 1 ? 0.3 : index === 2 ? 0.25 : 0.2;
        gain.gain.setValueAtTime(volume, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.8);
      });
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoAAACBhYqFh4qJhY6HhYaRi4aGk4mIh5mJiZqNjZmVl5uam6Scn6CjpqKloqyppayqrqevs7Cxs7O1tLa6t7u8vL/Ev8XEyMbJzcnMys7N0NLO09TX1djW2djb3dre3+Dg4uLk5ubm5+ro6ujr7O3u7/Hx8/T19Pf4+Pn7+/3+/gAA');
        audio.volume = 0.6; audio.play().catch(() => {}); orderAudioRef.current = audio;
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
      playSound('order');
    } catch { try { playSound('order'); } catch (e2) { console.warn('Waiter notification/audio operation failed:', e2); } }
  };

  const playMultipleOrderRings = () => {
    playOrderSound();
    setTimeout(() => playOrderSound(), 500);
    setTimeout(() => playOrderSound(), 1000);
    setTimeout(() => playOrderSound(), 1500);
  };

  const showCallNotification = (call) => {
    const message = `Table ${call.table} needs assistance - Please accept the call!`;
    addWaiterNotification('call', message, call);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        const n = new Notification(`New Call from Table ${call.table}`, {
          body: `Table ${call.table} needs assistance! ${call.message || 'Customer is waiting for service.'}`,
          tag: `call-${call.id}`, requireInteraction: true, silent: true,
        });
        n.onclick = () => { window.focus(); acceptCallHandler(call.id); n.close(); };
        setTimeout(() => { try { n.close(); } catch (e) { console.warn('Waiter notification/audio operation failed:', e); } }, 30000);
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
    }
    if (soundEnabled && soundOn) {
      sendNotification('New Call!', `Table ${call.table} needs assistance! Please accept the call.`, 'call', { table: call.table, callId: call.id });
    }
  };

  const showOrderNotification = (order) => {
    const message = `New order #${order.id} from Table ${order.table || 'Takeaway'} - Please accept the order!`;
    addWaiterNotification('order', message, order);
    if (soundEnabled && soundOn) playMultipleOrderRings();
    const toast = {
      id: nextNotificationId(),
      type: 'order',
      title: <><i className="bi bi-receipt"></i> New Order #{order.id}</>,
      message: `New order from Table ${order.table || 'Takeaway'}! Please accept and prepare.`,
      orderId: order.id,
      table: order.table,
      timestamp: new Date().toLocaleTimeString(),
    };
    setToastNotifications(prev => [toast, ...prev]);
    setTimeout(() => setToastNotifications(prev => prev.filter(t => t.id !== toast.id)), 30000);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        const n = new Notification(`New Order #${order.id}`, {
          body: `New order from Table ${order.table || 'Takeaway'}! Please accept and prepare.`,
          tag: `order-${order.id}`, requireInteraction: true, silent: true,
        });
        n.onclick = () => { window.focus(); acceptOrderHandler(order.id); n.close(); };
        setTimeout(() => { try { n.close(); } catch (e) { console.warn('Waiter notification/audio operation failed:', e); } }, 30000);
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
    }
    if (soundEnabled && soundOn) {
      sendNotification('New Order!', `Order #${order.id} from Table ${order.table || 'Takeaway'} - Please accept!`, 'order', { orderId: order.id, table: order.table });
    }
  };

  const showOrderReadyNotification = (order) => {
    const title = `Order #${order.id} is ready`;
    const message = `Order from Table ${order.table || 'Takeaway'} is ready to serve.`;
    addWaiterNotification('order_ready', message, { orderId: order.id });
    const toast = {
      id: nextNotificationId(),
      type: 'order_ready',
      title: <><i className="bi bi-check-circle-fill"></i> Order Ready</>,
      message,
      orderId: order.id,
      table: order.table,
      timestamp: new Date().toLocaleTimeString(),
    };
    setToastNotifications((current) => [toast, ...current]);
    setTimeout(() => setToastNotifications((current) => current.filter((item) => item.id !== toast.id)), 30000);
    if (soundEnabled && soundOn) playOrderSound();
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        const notification = new Notification(title, {
          body: message,
          tag: `order-ready-${order.id}`,
        });
        notification.onclick = () => {
          window.focus();
          setActiveTab("myorders");
          notification.close();
        };
        setTimeout(() => notification.close(), 30000);
      } catch (error) {
        console.warn("Waiter ready notification failed:", error);
      }
    }
    if (soundEnabled && soundOn) {
      sendNotification(title, message, "order", { orderId: order.id, table: order.table });
    }
  };

  const handleToggleSound = () => {
    const newState = !soundOn;
    setSoundOn(newState);
    if (!soundEnabled) toggleSound();
    if (newState) {
      setTimeout(() => { playSound('info'); sendNotification('Sound On', 'Notification sounds enabled', 'info'); }, 200);
    } else {
      stopRinging(); stopAllSounds();
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
      if (orderAudioRef.current) { orderAudioRef.current.pause(); orderAudioRef.current = null; }
      sendNotification('Sound Off', 'Notification sounds disabled', 'info');
    }
  };

  const checkForUpdates = () => {
    if (hasAuthToken()) {
      loadBackendData();
      return;
    }
    const calls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || "[]");
    const pendingCalls = calls.filter(c => c.status === 'pending');
    if (pendingCalls.length === 0) {
      if (ringing) { setRinging(false); stopRinging(); setToastNotifications([]); }
      setActiveCalls(calls);
    } else {
      const newPendingCalls = pendingCalls.filter(c => !processedCallIds.current.has(String(c.id)));
      if (newPendingCalls.length > 0) {
        newPendingCalls.forEach(call => {
          processedCallIds.current.add(String(call.id));
          setRinging(true); startRinging();
          showCallNotification(call); showToastNotification(call);
        });
      }
      if (calls.length !== activeCalls.length || JSON.stringify(calls) !== JSON.stringify(activeCalls)) setActiveCalls(calls);
    }
  };

  useEffect(() => {
    dashboardActionsRef.current = {
      loadData,
      loadBackendData,
      loadPublicWaiters,
      checkForUpdates,
    };
  });

  const acceptCallHandler = async (callId) => {
    const call = activeCalls.find(c => c.id === callId);
    if (!call) return;
    if (hasAuthToken()) {
      const response = await fetch(`${BACKEND}/api/waiter-calls/${encodeURIComponent(restaurantId)}/${encodeURIComponent(callId)}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "assigned" }),
      });
      if (!response.ok) {
        setIsOnline(false);
        return;
      }
    }
    isAcceptingRef.current = true;
    acceptWaiterCall(restaurantId, callId, waiter?.name || 'Waiter');
    const currentCalls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || "[]");
    setActiveCalls(currentCalls);
    processedCallIds.current.delete(String(callId));
    setToastNotifications(prev => prev.filter((toast) => toast.callId !== callId));
    previousCallIds.current.delete(String(callId));
    addWaiterNotification('system', `You accepted call from Table ${call.table}`, call);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`Call Accepted - Table ${call.table}`, {
          body: `You are now assigned to Table ${call.table}. Please go and assist them.`,
          tag: `accepted-${call.id}`,
        });
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
    }
    const customerNotif = {
      id: nextNotificationId(), type: 'waiter_accepted', table: call.table,
      message: `Waiter is coming to Table ${call.table}`, timestamp: new Date().toISOString(),
    };
    localStorage.setItem(`waiter-accepted-${restaurantId}-${call.table}`, JSON.stringify(customerNotif));
    setTimeout(() => { isAcceptingRef.current = false; }, 1000);
    if (hasAuthToken()) loadBackendData();
  };

  const completeCallHandler = async (callId) => {
    if (hasAuthToken()) {
      const response = await fetch(`${BACKEND}/api/waiter-calls/${encodeURIComponent(restaurantId)}/${encodeURIComponent(callId)}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "resolved" }),
      });
      if (!response.ok) {
        setIsOnline(false);
        return;
      }
      await loadBackendData();
      return;
    }
    completeWaiterCall(restaurantId, callId);
  };

  const deleteAcceptedCall = (callId) => {
    const updatedCalls = activeCalls.filter(c => c.id !== callId);
    setActiveCalls(updatedCalls);
    localStorage.setItem(`waiter-calls-${restaurantId}`, JSON.stringify(updatedCalls));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
    previousCallIds.current.delete(String(callId));
    processedCallIds.current.delete(String(callId));
    addWaiterNotification('system', `Removed call from Table ${activeCalls.find(c => c.id === callId)?.table || 'Unknown'}`, {});
  };

  const clearAllAcceptedCalls = () => {
    const pendingCalls = activeCalls.filter(c => c.status === 'pending');
    setActiveCalls(pendingCalls);
    localStorage.setItem(`waiter-calls-${restaurantId}`, JSON.stringify(pendingCalls));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
    previousCallIds.current.clear();
    processedCallIds.current.clear();
    pendingCalls.forEach(call => {
      previousCallIds.current.add(String(call.id));
      if (call.status === 'pending') processedCallIds.current.add(String(call.id));
    });
    addWaiterNotification('system', 'All completed calls cleared', {});
  };

  

  const addWaiterNotification = (type, message, data) => {
    const newNotif = {
      id: nextNotificationId(), type, message, data,
      timestamp: new Date().toISOString(),
      read: false,
      waiterId: waiterId || "all",
    };
    const updated = [newNotif, ...notifications];
    setNotifications(updated);
    setUnreadCount(prev => prev + 1);
    const allNotifs = JSON.parse(localStorage.getItem(`waiter-notifications-${restaurantId}`) || "[]");
    allNotifs.unshift(newNotif);
    localStorage.setItem(`waiter-notifications-${restaurantId}`, JSON.stringify(allNotifs));
  };

  const acceptOrderHandler = async (orderId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    if (!await updateOrderStatus(orderId, "accepted")) return;
    setToastNotifications(prev => prev.filter(t => t.orderId !== orderId));
    logWaiterOrder(restaurantId, waiter?.name || 'Waiter', orderId, order.table || 'Takeaway', 'handled');
    addWaiterNotification('system', `You accepted order #${orderId}`, { orderId });
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`Order #${orderId} Accepted`, {
          body: `You have accepted order #${orderId} from Table ${order.table || 'Takeaway'}.`,
          tag: `order-accepted-${order.id}`,
        });
      } catch (e) { console.warn('Waiter notification/audio operation failed:', e); }
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    if (processingOrderIds.current.has(String(orderId))) return false;
    processingOrderIds.current.add(String(orderId));
    setUpdatingOrders((current) => ({ ...current, [orderId]: true }));
    setOrderError("");
    setOrderNotice("");
    let receivedResponse = false;
    try {
      if (!hasAuthToken()) throw new Error("Your staff session has expired. Sign in again.");
      const response = await fetch(`${BACKEND}/api/orders/${encodeURIComponent(restaurantId)}/${encodeURIComponent(orderId)}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: normalizeOrderStatus(status) }),
      });
      receivedResponse = true;
      const data = await response.json();
      if (!response.ok || !data?.success) {
        setIsOnline(true);
        throw new Error(data?.message || "Order status could not be updated.");
      }
      await loadBackendData();
      setOrderError("");
      setOrderNotice(`Order #${orderId} updated to ${String(status).replaceAll("_", " ")}.`);
      return true;
    } catch (error) {
      console.error("Waiter order update failed:", error);
      if (!receivedResponse) setIsOnline(false);
      setOrderError(error.message || "Order status could not be updated.");
      return false;
    } finally {
      processingOrderIds.current.delete(String(orderId));
      setUpdatingOrders((current) => ({ ...current, [orderId]: false }));
    }
  };

  const confirmCashPayment = async (order) => {
    if (!hasAuthToken() || order.payment?.method !== "cash" || order.payment?.status !== "pending") return;
    if (!window.confirm(`Confirm receipt of ${order.payment.currency || CURRENCY} ${Number(order.payment.amount).toFixed(2)} in cash?`)) return;
    try {
      const response = await fetch(
        `${BACKEND}/api/payments/${encodeURIComponent(restaurantId)}/${encodeURIComponent(order.id)}/confirm-cash`,
        { method: "POST", headers: authHeaders() }
      );
      const data = await response.json();
      if (!response.ok || !data?.success) throw new Error(data?.message || "Cash payment could not be confirmed.");
      await loadBackendData();
    } catch (error) {
      console.error("Cash payment confirmation failed:", error);
      setIsOnline(false);
    }
  };

  const getUnassignedOrders = () => orders.filter(o =>
    normalizeOrderStatus(o.status) === "pending" &&
    (o.assigned_waiter_id ?? o.assignedWaiterId) == null &&
    o.waiterAccess?.canManage === true
  );

  const getMyOrders = () => orders.filter(o =>
    (
      (o.assigned_waiter_id ?? o.assignedWaiterId) == null
        ? o.waiterAccess?.canManage === true
        : String(o.assigned_waiter_id ?? o.assignedWaiterId) === String(waiterId)
    ) &&
    !["completed", "cancelled", "collected"].includes(normalizeOrderStatus(o.status))
  );

  const orderStatusLabel = (order) => normalizeOrderStatus(order.status)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const orderItemQuantity = (item) => Number(item.quantity ?? item.qty ?? 1);
  const orderItemTotal = (item) => Number(item.lineTotal ?? Number(item.price || 0) * orderItemQuantity(item));

  const toggleDarkMode = () => {
    setIsDarkMode((current) => {
      const next = !current;
      localStorage.setItem("menuNova_waiterTheme", next ? "dark" : "light");
      return next;
    });
  };
  const toggleOnline = () => {
    setIsOnline(!isOnline);
    addWaiterNotification('system', isOnline ? 'You are now offline' : 'You are now online', {});
  };
  const generateWaiterQR = () => setShowQR(true);

  const pendingCalls = activeCalls.filter(c => c.status === 'pending');
  const myAssignedCalls = activeCalls.filter(c =>
    (c.status === 'assigned' || c.status === 'accepted') &&
    (c.assignedTo === waiter?.name || c.waiter === waiter?.name)
  );
  const unassignedOrders = getUnassignedOrders();
  const myOrders = getMyOrders();

  if (accessDenied) {
    return (
      <div style={styles.container}>
        <main style={{ ...styles.content, maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <div style={styles.error}>
            Your waiter session cannot access this restaurant. Sign in with an authorized staff account.
          </div>
          <button type="button" onClick={() => navigate(`/staff-login/${restaurantId}`)} style={styles.primaryButton}>
            Open Staff Login
          </button>
        </main>
      </div>
    );
  }

  if (showWaiterSelector && !waiter) {
    return (
      <div style={styles.container}>
        <div className="waiter-bg-image" style={styles.bgImage}></div>
        <div className="waiter-bg-overlay" style={styles.overlay}></div>
        <div style={styles.content}>
          <div style={styles.selectorCard}>
            <div style={styles.selectorHeader}>
              <div style={styles.selectorLogo}>
                <i className="bi bi-shop" style={{ fontSize: '32px', color: "#D4AF7A" }}></i>
              </div>
              <h1 style={styles.selectorTitle}>Select Your Profile</h1>
              <p style={styles.selectorSubtitle}>Choose your name to continue</p>
            </div>
            <div style={styles.selectorList}>
              {allWaiters.length === 0 ? (
                <div style={styles.emptyState}>
                  <i className="bi bi-people" style={{ fontSize: '48px', color: '#64748B' }}></i>
                  <p style={{ color: '#94A3B8', marginTop: '12px' }}>No waiters found. Contact manager.</p>
                </div>
              ) : (
                allWaiters.map(w => (
                  <button key={w.id} style={styles.selectorItem} onClick={() => selectWaiter(w)}>
                    <div style={styles.selectorAvatar}><i className="bi bi-person"></i></div>
                    <div style={styles.selectorInfo}>
                      <span style={styles.selectorName}>{w.name}</span>
                      <span style={styles.selectorRole}>{w.role}</span>
                    </div>
                    <i className="bi bi-chevron-right" style={{ color: '#64748B' }}></i>
                  </button>
                ))
              )}
            </div>
            <button style={styles.selectorBack} onClick={() => navigate(`/owner/${restaurantId}`)}>
              <i className="bi bi-arrow-left"></i> Back to Restaurant
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner}></div>
        <p style={styles.loadingText}>Loading dashboard...</p>
      </div>
    );
  }

  if (!restaurant || !waiter) {
    return (
      <div style={styles.container}>
        <div style={styles.errorCard}>
          <h1 style={styles.errorTitle}><i className="bi bi-emoji-frown"></i> Access Denied</h1>
          <p style={styles.errorText}>
            {!restaurant ? 'Restaurant not found.' : 'Invalid waiter credentials.'}
          </p>
          <button style={styles.homeBtn} onClick={() => navigate("/")}>
            <i className="bi bi-house-door"></i> Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={isDarkMode ? "waiter-dashboard waiter-theme-dark" : "waiter-dashboard waiter-theme-light"} style={{ ...styles.container, backgroundColor: isDarkMode ? '#211914' : '#F7F3EE' }}>
      <style>{`
        .waiter-dashboard {
          color: #fff9f2;
          transition: background .2s ease, color .2s ease;
        }
        .waiter-theme-light {
          background: #f7f3ee !important;
          color: #2a1d16 !important;
        }
        .waiter-theme-light .waiter-bg-overlay {
          background: rgba(247,243,238,.88) !important;
          backdrop-filter: blur(7px);
        }
        .waiter-theme-light .waiter-bg-image {
          opacity: .14;
          filter: saturate(.65) sepia(.18);
        }
        .waiter-theme-light::before {
          content: "";
          position: fixed;
          inset: 0;
          background: rgba(247,243,238,.72);
          pointer-events: none;
          z-index: 1;
        }
        .waiter-theme-light .waiter-dashboard-content {
          color: #2a1d16 !important;
        }
        .waiter-theme-light .waiter-dashboard-content h1,
        .waiter-theme-light .waiter-dashboard-content h2,
        .waiter-theme-light .waiter-dashboard-content h3,
        .waiter-theme-light .waiter-dashboard-content strong,
        .waiter-theme-light .waiter-dashboard-content .section-title {
          color: #2a1d16 !important;
        }
        .waiter-theme-light .waiter-dashboard-content p,
        .waiter-theme-light .waiter-dashboard-content span,
        .waiter-theme-light .waiter-dashboard-content label {
          color: #6f5847 !important;
        }
        .waiter-theme-light .waiter-dashboard-content button {
          color: #5b3824 !important;
        }
        .waiter-theme-light .waiter-dashboard-content .tab-active {
          background: #432d20 !important;
          color: #fff9f2 !important;
        }
        .waiter-theme-light .waiter-dashboard-content .tab-active * {
          color: #fff9f2 !important;
        }
        .waiter-theme-light .waiter-dashboard-content [style*="rgba(255,249,242"] {
          background: #fffdf9 !important;
          border-color: #e5d8ca !important;
          box-shadow: 0 10px 24px rgba(67,45,32,.08) !important;
        }
        .waiter-theme-light .waiter-dashboard-content [style*="rgba(30, 30, 50"],
        .waiter-theme-light .waiter-dashboard-content [style*="rgba(255,255,255,0.05)"] {
          background: #fffdf9 !important;
          border-color: #e5d8ca !important;
        }
        .waiter-theme-light .waiter-dashboard-content [style*="color: #F8FAFC"],
        .waiter-theme-light .waiter-dashboard-content [style*="color: #FFF9F2"] {
          color: #2a1d16 !important;
        }
        .waiter-theme-light .waiter-dashboard-content [style*="color: #94A3B8"],
        .waiter-theme-light .waiter-dashboard-content [style*="color: #D9C6B6"] {
          color: #806b5c !important;
        }
        .waiter-theme-light .waiter-dashboard-content select {
          background: #fffdf9 !important;
          color: #2a1d16 !important;
          border-color: #d9c9bb !important;
        }
        .waiter-theme-light .waiter-dashboard-content .theme-toggle {
          background: #432d20 !important;
          color: #fff9f2 !important;
        }
        .waiter-theme-dark .theme-toggle {
          background: #fff9f2 !important;
          color: #432d20 !important;
        }
        @media (max-width: 640px) {
          .waiter-dashboard-content { padding: 18px 12px !important; }
          .waiter-dashboard-content .header-right { width: 100%; }
        }
      `}</style>
      <div className="waiter-bg-image" style={styles.bgImage}></div>
      <div className="waiter-bg-overlay" style={styles.overlay}></div>

      <div className="waiter-dashboard-content" style={styles.content}>
        {toastNotifications.length > 0 && (
          <div style={styles.toastContainer}>
            {toastNotifications.map((toast) => (
              <div key={toast.id} className="toast-wrapper" style={styles.toastWrapper}>
                <div style={styles.toastCard}>
                  <div style={styles.toastHeader}>
                    <span style={styles.toastTitle}>{toast.title}</span>
                    <button style={styles.toastClose} onClick={() => dismissToast(toast.id)}>
                      <i className="bi bi-x"></i>
                    </button>
                  </div>
                  <div style={styles.toastBody}>
                    <p style={styles.toastMessage}>{toast.message}</p>
                    <p style={styles.toastTime}><i className="bi bi-clock"></i> {toast.timestamp}</p>
                  </div>
                  {toast.type === 'call' && (
                    <button style={styles.toastAcceptBtn} onClick={() => acceptCallFromToast(toast.callId, toast.id)}>
                      <i className="bi bi-check2"></i> Accept Call - Table {toast.table}
                    </button>
                  )}
                  {toast.type === 'order' && (
                    <button style={styles.toastAcceptBtn} onClick={() => { acceptOrderHandler(toast.orderId); dismissToast(toast.id); }}>
                      <i className="bi bi-check2"></i> Accept Order #{toast.orderId}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <div style={styles.brand}>
              <i className="bi bi-shop" style={styles.brandIcon}></i>
              <span style={styles.brandName}>MENUNOVA</span>
            </div>
            <h1 style={{ ...styles.restaurantName, color: '#F8FAFC' }}>{restaurant.name}</h1>
            <p style={{ ...styles.waiterName, color: '#94A3B8' }}>
              <i className="bi bi-person"></i> {waiter.name} • {waiter.role}
              <button style={styles.switchWaiterBtn} onClick={() => { setShowWaiterSelector(true); setWaiter(null); }}>
                <i className="bi bi-arrow-repeat"></i> Switch
              </button>
            </p>
          </div>
          <div style={styles.headerRight}>
            <button
              style={{ ...styles.soundToggleBtn, background: soundOn && soundEnabled ? "#10B981" : "#EF4444" }}
              onClick={handleToggleSound}
            >
              <i className={soundOn && soundEnabled ? "bi bi-volume-up" : "bi bi-volume-mute"}></i>
            </button>
            <button
              style={{ ...styles.qrBtn, background: 'rgba(220,38,38,0.1)', borderColor: 'rgba(220,38,38,0.3)', color: '#EF4444' }}
              onClick={() => { setIncidentForm({ type: '', area: '', description: '', priority: 'normal' }); setIncidentModal(true); }}
              title="Report Incident"
            >
              <i className="bi bi-exclamation-octagon"></i>
            </button>
            <button style={styles.qrBtn} onClick={generateWaiterQR}>
              <i className="bi bi-qr-code"></i>
            </button>
            <button style={{ ...styles.statusBtn, background: isOnline ? "#10B981" : "#EF4444" }} onClick={toggleOnline}>
              <span style={styles.statusDot}></span>
              {isOnline ? 'Online' : 'Offline'}
            </button>
            <button className="theme-toggle" style={styles.iconBtn} onClick={toggleDarkMode} title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"} aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}>
              <i className={isDarkMode ? "bi bi-sun" : "bi bi-moon"}></i>
            </button>
            <button style={styles.iconBtn} onClick={() => setShowNotifications(!showNotifications)}>
              <i className="bi bi-bell"></i>
              {unreadCount > 0 && <span style={styles.badge}>{unreadCount}</span>}
            </button>
          </div>
        </div>

        <div style={{
          ...styles.soundStatusBar,
          background: soundOn && soundEnabled ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
          borderColor: soundOn && soundEnabled ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
        }}>
          <span style={{ ...styles.soundStatusDot, background: soundOn && soundEnabled ? "#10B981" : "#EF4444" }} />
          <span style={styles.soundStatusText}>
            <i className={soundOn && soundEnabled ? "bi bi-volume-up" : "bi bi-volume-mute"}></i>
            {soundOn && soundEnabled ? ' Sound notifications ON' : ' Sound notifications OFF'}
          </span>
          {soundOn && soundEnabled && (
            <button style={styles.testSoundBtn} onClick={() => { playMultipleOrderRings(); sendNotification('Test Order Sound', 'Order sound is working!', 'order'); }}>
              <i className="bi bi-soundwave"></i> Test Sound
            </button>
          )}
        </div>

        {ringing && pendingCalls.length > 0 && (
          <div style={styles.ringingAlert}>
            <div style={styles.ringingContent}>
              <i className="bi bi-bell" style={{ fontSize: '28px', color: "#F97316", animation: 'ring 0.5s infinite' }}></i>
              <span style={styles.ringingText}>
                <i className="bi bi-bell-fill"></i> Incoming call from <strong>Table {pendingCalls[0]?.table || 'Unknown'}</strong>!
                {pendingCalls[0]?.message && ` - ${pendingCalls[0].message}`}
              </span>
            </div>
          </div>
        )}

        <div style={styles.statsGrid}>
          <div style={{ ...styles.statCard, borderColor: "#2563EB" }}>
            <i className="bi bi-bell" style={{ color: "#F97316" }}></i>
            <span style={styles.statValue}>{pendingCalls.length}</span>
            <span style={styles.statLabel}>Pending Calls</span>
          </div>
          <div style={{ ...styles.statCard, borderColor: "#10B981" }}>
            <i className="bi bi-receipt" style={{ color: "#2563EB" }}></i>
            <span style={styles.statValue}>{unassignedOrders.length}</span>
            <span style={styles.statLabel}>Available Orders</span>
          </div>
          <div style={{ ...styles.statCard, borderColor: "#8B5CF6" }}>
            <i className="bi bi-check-circle" style={{ color: "#10B981" }}></i>
            <span style={styles.statValue}>{myOrders.length}</span>
            <span style={styles.statLabel}>My Orders</span>
          </div>
          <div style={{ ...styles.statCard, borderColor: "#EF4444" }}>
            <i className="bi bi-exclamation-triangle" style={{ color: "#EF4444" }}></i>
            <span style={styles.statValue}>{myAssignedCalls.length}</span>
            <span style={styles.statLabel}>Active Calls</span>
          </div>
        </div>

        {showNotifications && (
          <div style={styles.notificationDropdown}>
            <div style={styles.notificationHeader}>
              <span><i className="bi bi-bell"></i> Notifications</span>
              {unreadCount > 0 && (
                <button style={styles.markAllRead} onClick={() => {
                  const updated = notifications.map(n => ({ ...n, read: true }));
                  setNotifications(updated);
                  setUnreadCount(0);
                }}>
                  <i className="bi bi-check-all"></i> Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p style={styles.noNotifications}><i className="bi bi-info-circle"></i> No notifications</p>
            ) : (
              notifications.slice(0, 10).map((notif) => (
                <div
                  key={notif.id}
                  style={{
                    ...styles.notificationItem,
                    background: notif.read ? 'transparent' : (isDarkMode ? 'rgba(37,99,235,0.1)' : '#EFF4FF'),
                  }}
                  onClick={() => {
                    const updated = notifications.map(n => n.id === notif.id ? { ...n, read: true } : n);
                    setNotifications(updated);
                    setUnreadCount(updated.filter(n => !n.read).length);
                  }}
                >
                  <div style={styles.notificationIcon}>
                    <i className={`bi ${notif.type === 'order' ? 'bi-receipt' : notif.type === 'call' ? 'bi-bell' : 'bi-info-circle'}`}></i>
                  </div>
                  <div style={styles.notificationContent}>
                    <p style={styles.notificationMessage}>{notif.message}</p>
                    <span style={styles.notificationTime}>
                      <i className="bi bi-clock"></i> {new Date(notif.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <div style={styles.tabs}>
          <button className={activeTab === 'calls' ? "tab-active" : ""} style={{ ...styles.tabBtn, ...(activeTab === 'calls' ? styles.tabActive : {}) }} onClick={() => setActiveTab('calls')}>
            <i className="bi bi-bell"></i> Calls
            {pendingCalls.length > 0 && <span style={styles.tabBadge}>{pendingCalls.length}</span>}
          </button>
          <button className={activeTab === 'orders' ? "tab-active" : ""} style={{ ...styles.tabBtn, ...(activeTab === 'orders' ? styles.tabActive : {}) }} onClick={() => setActiveTab('orders')}>
            <i className="bi bi-receipt"></i> Orders
            {orders.length > 0 && <span style={styles.tabBadge}>{orders.length}</span>}
          </button>
          <button className={activeTab === 'myorders' ? "tab-active" : ""} style={{ ...styles.tabBtn, ...(activeTab === 'myorders' ? styles.tabActive : {}) }} onClick={() => setActiveTab('myorders')}>
            <i className="bi bi-check-circle"></i> My Orders
            {myOrders.length > 0 && <span style={styles.tabBadge}>{myOrders.length}</span>}
          </button>
        </div>
        {orderError && <p role="alert" style={styles.orderError}>{orderError}</p>}
        {orderNotice && <p role="status" style={styles.orderNotice}>{orderNotice}</p>}

        {/* CALLS TAB */}
        {activeTab === 'calls' && (
          <>
            {pendingCalls.length === 0 && myAssignedCalls.length === 0 ? (
              <div style={styles.emptyState}>
                <i className="bi bi-check-circle" style={{ ...styles.emptyIcon, color: "#10B981" }}></i>
                <h3 style={{ ...styles.emptyTitle, color: '#F8FAFC' }}>No active calls</h3>
                <p style={{ ...styles.emptyText, color: '#94A3B8' }}>
                  <i className="bi bi-info-circle"></i> No customers are calling right now.
                </p>
              </div>
            ) : (
              <>
                {pendingCalls.length > 0 && (
                  <div style={styles.section}>
                    <div style={styles.sectionHeader}>
                      <h2 style={{ ...styles.sectionTitle, color: '#F8FAFC' }}>
                        <i className="bi bi-bell" style={{ color: "#F97316" }}></i> Incoming Calls
                      </h2>
                      <span style={styles.badgeCount}>{pendingCalls.length}</span>
                    </div>
                    <div style={styles.callsGrid}>
                      {pendingCalls.map((call) => (
                        <div key={call.id} style={styles.callCard}>
                          <div style={styles.callTableNumber}>
                            <i className="bi bi-grid" style={{ fontSize: '24px', color: "#F97316" }}></i>
                            <span style={{ fontSize: '36px', fontWeight: 700, color: '#FFFFFF' }}>
                              Table {call.table || 'Unknown'}
                            </span>
                          </div>
                          <div style={styles.callHeader}>
                            <span style={styles.callTime}>
                              <i className="bi bi-clock"></i> {new Date(call.timestamp || call.requestedAt).toLocaleTimeString()}
                            </span>
                            <span style={styles.callStatus}>
                              <i className="bi bi-circle-fill" style={{ color: '#EF4444', fontSize: '10px' }}></i> Waiting
                            </span>
                          </div>
                          <p style={styles.callMessage}>
                            <i className="bi bi-chat-dots"></i> {call.message || 'Customer needs assistance'}
                          </p>
                          <button style={styles.acceptCallBtn} onClick={() => acceptCallHandler(call.id)}>
                            <i className="bi bi-check2"></i> Accept Call - Table {call.table || 'Unknown'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {myAssignedCalls.length > 0 && (
                  <div style={styles.section}>
                    <div style={styles.sectionHeader}>
                      <h2 style={{ ...styles.sectionTitle, color: '#F8FAFC' }}>
                        <i className="bi bi-check-circle" style={{ color: "#10B981" }}></i> Your Assigned Calls
                      </h2>
                      <div style={styles.sectionActions}>
                        <span style={styles.badgeCount}>{myAssignedCalls.length}</span>
                        <button style={styles.clearAllBtn} onClick={clearAllAcceptedCalls}>
                          <i className="bi bi-trash"></i> Clear All
                        </button>
                      </div>
                    </div>
                    <div style={styles.callsGrid}>
                      {myAssignedCalls.map((call) => (
                        <div key={call.id} style={{ ...styles.callCard, borderColor: "#10B981", animation: 'none' }}>
                          <div style={styles.callTableNumber}>
                            <i className="bi bi-grid" style={{ fontSize: '24px', color: "#10B981" }}></i>
                            <span style={{ fontSize: '36px', fontWeight: 700, color: '#FFFFFF' }}>
                              Table {call.table || 'Unknown'}
                            </span>
                          </div>
                          <div style={styles.callHeader}>
                            <span style={styles.callTime}>
                              <i className="bi bi-clock"></i> {new Date(call.timestamp || call.requestedAt).toLocaleTimeString()}
                            </span>
                            <span style={{ ...styles.callStatus, background: 'rgba(16,185,129,0.2)', color: "#10B981" }}>
                              <i className="bi bi-check-circle-fill"></i> Assigned to you
                            </span>
                          </div>
                          <p style={styles.callMessage}>
                            <i className="bi bi-chat-dots"></i> {call.message || 'Customer needs assistance'}
                          </p>
                          <div style={styles.callFooter}>
                            <span style={{ color: '#94A3B8', fontSize: '13px' }}>
                              <i className="bi bi-check-circle" style={{ color: "#10B981" }}></i> Accepted at{' '}
                              {call.assignedAt || call.acceptedAt
                                ? new Date(call.assignedAt || call.acceptedAt).toLocaleTimeString()
                                : "Time unavailable"}
                            </span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                style={{ ...styles.deleteCallBtn, background: 'rgba(16,185,129,0.1)', borderColor: 'rgba(16,185,129,0.3)', color: '#10B981' }}
                                onClick={() => completeCallHandler(call.id)}
                                title="Mark completed"
                              >
                                <i className="bi bi-check-lg"></i>
                              </button>
                              <button style={styles.deleteCallBtn} onClick={() => deleteAcceptedCall(call.id)} title="Remove">
                                <i className="bi bi-trash"></i>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <>
            {orders.length === 0 ? (
              <div style={styles.emptyState}>
                <i className="bi bi-receipt" style={{ ...styles.emptyIcon, color: "#10B981" }}></i>
                <h3 style={{ ...styles.emptyTitle, color: '#F8FAFC' }}>No restaurant orders</h3>
                <p style={{ ...styles.emptyText, color: '#94A3B8' }}>
                  <i className="bi bi-info-circle"></i> New customer orders will appear here.
                </p>
              </div>
            ) : (
              <div style={styles.section}>
                <div style={styles.sectionHeader}>
                  <h2 style={{ ...styles.sectionTitle, color: '#F8FAFC' }}>
                    <i className="bi bi-receipt" style={{ color: "#2563EB" }}></i> Restaurant Orders
                  </h2>
                  <div style={styles.sectionActions}>
                    <span style={styles.badgeCount}>{orders.length}</span>
                    <button
                      type="button"
                      style={styles.refreshOrdersBtn}
                      disabled={loading}
                      onClick={() => {
                        setOrderError("");
                        setOrderNotice("");
                        void loadBackendData();
                      }}
                    >
                      Refresh Orders
                    </button>
                  </div>
                </div>
                <div style={styles.ordersGrid}>
                  {orders.map((order) => {
                    const status = normalizeOrderStatus(order.status);
                    const assignedName = order.assigned_waiter_name ?? order.assignedWaiterName;
                    return (
                    <div key={order.id} style={styles.orderCard}>
                      <div style={styles.orderHeader}>
                        <span style={styles.orderId}>Order #{order.id}</span>
                        <span style={styles.orderTable}>
                          <i className="bi bi-grid"></i> Table {order.table || '—'}
                        </span>
                        <span style={styles.orderStatus}>{orderStatusLabel(order)}</span>
                      </div>
                      <div style={styles.orderCustomer}>
                        {order.customerName && <span>Customer: {order.customerName}</span>}
                        {order.customerPhone && <span>Phone: {order.customerPhone}</span>}
                        {order.created_at && <span>{new Date(order.created_at).toLocaleString()}</span>}
                        {assignedName && <span>Assigned to: {assignedName}</span>}
                      </div>
                      <div style={styles.orderItems}>
                        {(order.items || []).map((item, idx) => (
                          <span key={`${item.id || item.name || "item"}-${idx}`} style={styles.orderItem}>
                            <i className="bi bi-dot"></i> {item.name} × {orderItemQuantity(item)}
                            {" · "}{CURRENCY} {Number(item.price || 0).toFixed(2)} each
                            {" · "}{CURRENCY} {orderItemTotal(item).toFixed(2)}
                          </span>
                        ))}
                      </div>
                      <div style={styles.orderFooter}>
                        <span style={styles.orderTotal}>{CURRENCY} {Number(order.total ?? order.totalPrice ?? order.price ?? 0).toFixed(2)}</span>
                        <span style={styles.paymentStatus}>
                          Payment: {order.payment?.status || order.paymentStatus || "pending"}
                          {order.payment?.method ? ` · ${order.payment.method}` : ""}
                        </span>
                        {status === "pending" && order.waiterAccess?.canManage && (
                          <>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrders[order.id])}
                              style={styles.acceptOrderBtn}
                              onClick={() => void acceptOrderHandler(order.id)}
                            >
                              {updatingOrders[order.id] ? "Accepting…" : <><i className="bi bi-check2"></i> Accept</>}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrders[order.id])}
                              style={styles.cancelOrderBtn}
                              onClick={() => void updateOrderStatus(order.id, "cancelled")}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {status === "pending" && !order.waiterAccess?.canManage && (
                          <span style={styles.orderAssignmentNotice}>Not assigned to your table or waiter profile.</span>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* MY ORDERS TAB */}
        {activeTab === 'myorders' && (
          <>
            {myOrders.length === 0 ? (
              <div style={styles.emptyState}>
                <i className="bi bi-check-circle" style={{ ...styles.emptyIcon, color: "#10B981" }}></i>
                <h3 style={{ ...styles.emptyTitle, color: '#F8FAFC' }}>No orders assigned</h3>
                <p style={{ ...styles.emptyText, color: '#94A3B8' }}>
                  <i className="bi bi-info-circle"></i> You haven't accepted any orders yet.
                </p>
              </div>
            ) : (
              <div style={styles.section}>
                <div style={styles.sectionHeader}>
                  <h2 style={{ ...styles.sectionTitle, color: '#F8FAFC' }}>
                    <i className="bi bi-check-circle" style={{ color: "#10B981" }}></i> Your Orders
                  </h2>
                  <span style={styles.badgeCount}>{myOrders.length}</span>
                </div>
                <div style={styles.ordersGrid}>
                  {myOrders.map((order) => (
                    <div key={order.id} style={{ ...styles.orderCard, borderColor: "#10B981" }}>
                      <div style={styles.orderHeader}>
                        <span style={styles.orderId}>#{order.id}</span>
                        <span style={styles.orderTable}>
                          <i className="bi bi-grid"></i> {order.table || 'Takeaway'}
                        </span>
                        <span style={{
                          ...styles.orderStatus,
                          background: normalizeOrderStatus(order.status) === 'completed' ? "#10B981" :
                                     normalizeOrderStatus(order.status) === 'preparing' ? "#F97316" :
                                     normalizeOrderStatus(order.status) === 'ready' ? "#2563EB" : '#94A3B8',
                        }}>
                          <i className={`bi ${normalizeOrderStatus(order.status) === 'completed' ? 'bi-check-circle-fill' : normalizeOrderStatus(order.status) === 'preparing' ? 'bi-fire' : normalizeOrderStatus(order.status) === 'ready' ? 'bi-check-circle' : 'bi-clock'}`}></i>{' '}
                          {normalizeOrderStatus(order.status).replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}
                        </span>
                      </div>
                      <div style={styles.orderCustomer}>
                        {order.customerName && <span>Customer: {order.customerName}</span>}
                        {order.customerPhone && <span>Phone: {order.customerPhone}</span>}
                        {order.created_at && <span>{new Date(order.created_at).toLocaleString()}</span>}
                      </div>
                      <div style={styles.orderItems}>
                        {(order.items || []).map((item, idx) => (
                          <span key={`${item.id || item.name || "item"}-${idx}`} style={styles.orderItem}>
                            <i className="bi bi-dot"></i> {item.name} × {orderItemQuantity(item)}
                            {" · "}{CURRENCY} {Number(item.price || 0).toFixed(2)} each
                            {" · "}{CURRENCY} {orderItemTotal(item).toFixed(2)}
                          </span>
                        ))}
                      </div>
                      <div style={styles.orderFooter}>
                        <span style={styles.orderTotal}>{CURRENCY} {Number(order.total ?? order.totalPrice ?? order.price ?? 0).toFixed(2)}</span>
                        <div style={styles.paymentStatus}>
                          Payment: {order.payment?.status || order.paymentStatus || "pending"}
                          {order.payment?.method ? ` · ${order.payment.method}` : ""}
                        </div>
                        {order.payment?.method === "cash" && order.payment?.status === "pending" && hasAuthToken() && (
                          <button
                            type="button"
                            onClick={() => void confirmCashPayment(order)}
                            style={{ ...styles.statusBtn, background: "#059669" }}
                          >
                            Mark Paid
                          </button>
                        )}
                        <div style={styles.orderActions}>
                          {normalizeOrderStatus(order.status) === "pending" && order.waiterAccess?.canManage && (
                            <>
                              <button type="button" disabled={Boolean(updatingOrders[order.id])} style={styles.acceptOrderBtn} onClick={() => void acceptOrderHandler(order.id)}>
                                Accept Order
                              </button>
                              <button type="button" disabled={Boolean(updatingOrders[order.id])} style={styles.cancelOrderBtn} onClick={() => void updateOrderStatus(order.id, "cancelled")}>
                                Cancel
                              </button>
                            </>
                          )}
                          {normalizeOrderStatus(order.status) === "accepted" && (
                            <button type="button" disabled={Boolean(updatingOrders[order.id])} style={styles.statusBtn} onClick={() => void updateOrderStatus(order.id, "cancelled")}>
                              Cancel Order
                            </button>
                          )}
                          {normalizeOrderStatus(order.status) === "ready" && (
                            <button type="button" disabled={Boolean(updatingOrders[order.id])} style={styles.acceptOrderBtn} onClick={() => void updateOrderStatus(order.id, "completed")}>
                              Mark Served / Completed
                            </button>
                          )}
                          {normalizeOrderStatus(order.status) === "ready_for_collection" && (
                            <button type="button" disabled={Boolean(updatingOrders[order.id])} style={styles.acceptOrderBtn} onClick={() => void updateOrderStatus(order.id, "collected")}>
                              Mark Collected
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* QR Modal */}
      {showQR && (
        <div style={styles.qrOverlay} onClick={() => setShowQR(false)}>
          <div style={styles.qrModal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.qrHeader}>
              <h3 style={styles.qrTitle}><i className="bi bi-qr-code"></i> Waiter Entrance QR</h3>
              <button style={styles.qrClose} onClick={() => setShowQR(false)}>
                <i className="bi bi-x"></i>
              </button>
            </div>
            <div style={styles.qrBody}>
              <div style={styles.qrCodeContainer}>
                <QRCodeCanvas value={`${window.location.origin}/waiter/${restaurantId}`} size={200} level="H" />
              </div>
              <p style={styles.qrName}>{restaurant?.name}</p>
              <p style={styles.qrId}><i className="bi bi-people"></i> All Waiters</p>
              <p style={styles.qrHint}><i className="bi bi-info-circle"></i> Scan to select your profile</p>
              <button
                style={styles.qrCopyBtn}
                onClick={() => {
                  const url = `${window.location.origin}/waiter/${restaurantId}`;
                  navigator.clipboard.writeText(url);
                  alert('Link copied to clipboard!');
                }}
              >
                <i className="bi bi-clipboard"></i> Copy Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INCIDENT MODAL */}
      {incidentModal && (
        <div style={styles.qrOverlay} onClick={() => setIncidentModal(false)}>
          <div style={{ ...styles.qrModal, colorScheme: 'dark' }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.qrHeader}>
              <h3 style={styles.qrTitle}>
                <i className="bi bi-exclamation-octagon" style={{ color: '#DC2626' }}></i> Report Incident
              </h3>
              <button style={styles.qrClose} onClick={() => setIncidentModal(false)}>
                <i className="bi bi-x"></i>
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={{ color: '#F8FAFC', fontSize: 13 }}>
                Type
                <input
                  type="text"
                  value={incidentForm.type}
                  onChange={(e) => setIncidentForm({ ...incidentForm, type: e.target.value })}
                  placeholder="e.g. Broken AC, Customer fell, Spilled soup..."
                  style={{
                    width: '100%', marginTop: 6, padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8, color: '#F8FAFC', fontSize: 14,
                  }}
                />
              </label>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {['Customer Complaint', 'Broken Equipment', 'Food Spilled', 'Unsafe Situation', 'Kitchen Problem', 'POS Issue', 'Cleaning Needed'].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setIncidentForm({ ...incidentForm, type: s })}
                    style={{
                      padding: '4px 10px', borderRadius: 12, fontSize: 11,
                      border: '1px solid rgba(212,175,122,0.3)',
                      background: 'rgba(212,175,122,0.05)',
                      color: '#D4AF7A', cursor: 'pointer',
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <label style={{ color: '#F8FAFC', fontSize: 13 }}>
                Area / Table
                <input
                  type="text"
                  value={incidentForm.area}
                  onChange={(e) => setIncidentForm({ ...incidentForm, area: e.target.value })}
                  placeholder="e.g. Table 5 or Kitchen"
                  style={{
                    width: '100%', marginTop: 6, padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8, color: '#F8FAFC', fontSize: 14,
                  }}
                />
              </label>

              <label style={{ color: '#F8FAFC', fontSize: 13 }}>
                Priority
                <select
                  value={incidentForm.priority}
                  onChange={(e) => setIncidentForm({ ...incidentForm, priority: e.target.value })}
                  style={{
                    width: '100%', marginTop: 6, padding: '10px 12px',
                    background: '#1E293B',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 8, color: '#F8FAFC', fontSize: 14,
                    colorScheme: 'dark',
                  }}
                >
                  <option style={{ background: '#1E293B', color: '#F8FAFC' }} value="urgent">Urgent</option>
                  <option style={{ background: '#1E293B', color: '#F8FAFC' }} value="high">High</option>
                  <option style={{ background: '#1E293B', color: '#F8FAFC' }} value="normal">Normal</option>
                  <option style={{ background: '#1E293B', color: '#F8FAFC' }} value="low">Low</option>
                </select>
              </label>

              <label style={{ color: '#F8FAFC', fontSize: 13 }}>
                Description
                <textarea
                  value={incidentForm.description}
                  onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })}
                  placeholder="Describe what happened..."
                  rows={3}
                  style={{
                    width: '100%', marginTop: 6, padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8, color: '#F8FAFC', fontSize: 14,
                    fontFamily: 'inherit', resize: 'vertical',
                  }}
                />
              </label>

              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button
                  onClick={() => setIncidentModal(false)}
                  style={{
                    flex: 1, padding: 10, borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'transparent', color: '#94A3B8',
                    fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!incidentForm.type.trim()) {
                      alert('Please enter the incident type');
                      return;
                    }
                    if (!incidentForm.description.trim()) {
                      alert('Please describe what happened');
                      return;
                    }
                    reportIncident(restaurantId, {
                      type: incidentForm.type.trim(),
                      area: incidentForm.area.trim() || 'Unspecified',
                      description: incidentForm.description.trim(),
                      priority: incidentForm.priority,
                      waiter: waiter?.name || 'Waiter',
                    });
                    addWaiterNotification('system', `Incident reported: ${incidentForm.type}`, {});
                    setIncidentModal(false);
                    alert('Incident reported to owner');
                  }}
                  style={{
                    flex: 2, padding: 10, borderRadius: 8,
                    border: 'none', background: '#DC2626', color: '#FFF',
                    fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  <i className="bi bi-send"></i> Send Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes pulse { 0% { opacity: 0.6; transform: scale(1); } 50% { opacity: 1; transform: scale(1.05); } 100% { opacity: 0.6; transform: scale(1); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes ring { 0% { transform: rotate(0deg); } 25% { transform: rotate(10deg); } 50% { transform: rotate(-10deg); } 75% { transform: rotate(10deg); } 100% { transform: rotate(0deg); } }
        .toast-wrapper { animation: slideIn 0.5s ease forwards; }
        .call-card { animation: fadeIn 0.3s ease forwards; }
        .call-card:first-child { animation: pulse 2s infinite, fadeIn 0.3s ease forwards; }
        select option {
          background: #1E293B !important;
          color: #F8FAFC !important;
        }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: rgba(255,255,255,0.05); }
        ::-webkit-scrollbar-thumb { background: rgba(212,175,122,0.3); border-radius: 3px; }
      `}</style>
    </div>
  );
}

// ===== STYLES =====
const styles = {
  container: { minHeight: "100vh", background: "linear-gradient(135deg, #211914 0%, #3A281E 52%, #17110D 100%)", position: "relative", overflow: "hidden" },
  bgImage: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 400\"%3E%3Cdefs%3E%3ClinearGradient id=\"a\"%3E%3Cstop offset=\"0%25\" stop-color=\"%23FF7A18\" stop-opacity=\"0.05\"/%3E%3Cstop offset=\"100%25\" stop-color=\"%23D4AF7A\" stop-opacity=\"0.02\"/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d=\"M0 200h400v200H0z\" fill=\"url(%23a)\"/%3E%3C/svg%3E')", backgroundSize: "cover", zIndex: 0 },
  overlay: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(33, 25, 20, 0.78)", backdropFilter: "blur(4px)", zIndex: 1 },
  content: { position: "relative", zIndex: 2, maxWidth: "1240px", margin: "0 auto", padding: "28px clamp(16px, 3vw, 36px)", minHeight: "100vh" },
  toastContainer: { position: "fixed", top: "80px", right: "20px", zIndex: 9999, display: "flex", flexDirection: "column", gap: "10px", maxWidth: "400px", width: "100%" },
  toastWrapper: { animation: "slideIn 0.5s ease forwards" },
  toastCard: { background: "#FFF9F2", backdropFilter: "blur(10px)", borderRadius: "16px", padding: "18px", border: "1px solid #D9C2AE", boxShadow: "0 14px 34px rgba(24,16,11,0.3)" },
  toastHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" },
  toastTitle: { color: "#3A281E", fontWeight: 800, fontSize: "15px" },
  toastClose: { background: "#F1E5DA", border: "none", color: "#76513B", cursor: "pointer", fontSize: "16px", padding: "2px 8px", borderRadius: "7px" },
  toastBody: { marginBottom: "12px" },
  toastMessage: { color: "#6F5847", fontSize: "14px", margin: "0 0 4px 0" },
  toastTime: { color: "#967E6C", fontSize: "12px", margin: 0 },
  toastAcceptBtn: { width: "100%", padding: "10px", borderRadius: "9px", border: "none", background: "#8C542F", color: "#FFF9F2", fontWeight: 800, cursor: "pointer", fontSize: "14px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px", flexWrap: "wrap", gap: "16px" },
  headerLeft: { flex: 1 },
  headerRight: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" },
  brand: { display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" },
  brandIcon: { fontSize: "24px", color: "#E6B98E" },
  brandName: { fontSize: "18px", fontWeight: 800, color: "#E6B98E", letterSpacing: "1px" },
  restaurantName: { fontSize: "clamp(26px, 4vw, 34px)", fontWeight: 700, margin: "6px 0", color: "#FFF9F2", fontFamily: "'Georgia', serif", letterSpacing: "-.03em" },
  waiterName: { fontSize: "14px", color: "#D9C6B6", display: "flex", alignItems: "center", gap: "8px" },
  switchWaiterBtn: { background: "rgba(230,185,142,0.12)", border: "1px solid rgba(230,185,142,0.3)", color: "#F0C9A3", padding: "5px 12px", borderRadius: "20px", cursor: "pointer", fontSize: "12px" },
  soundToggleBtn: { width: "36px", height: "36px", borderRadius: "50%", border: "none", color: "#fff", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center" },
  soundStatusBar: { display: "flex", alignItems: "center", gap: "10px", padding: "11px 16px", borderRadius: "12px", marginBottom: "20px", border: "1px solid" },
  soundStatusDot: { width: "8px", height: "8px", borderRadius: "50%", display: "inline-block" },
  soundStatusText: { fontSize: "13px", fontWeight: 500, color: "#F8FAFC", flex: 1 },
  testSoundBtn: { padding: "6px 14px", borderRadius: "8px", border: "1px solid rgba(230,185,142,0.3)", background: "rgba(230,185,142,0.08)", color: "#E6B98E", cursor: "pointer", fontSize: "12px" },
  qrBtn: { width: "36px", height: "36px", borderRadius: "50%", border: "1px solid rgba(212,175,122,0.2)", background: "rgba(212,175,122,0.05)", color: "#D4AF7A", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center" },
  statusBtn: { padding: "6px 14px", borderRadius: "20px", border: "none", color: "#fff", cursor: "pointer", fontSize: "12px", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" },
  statusDot: { width: "6px", height: "6px", borderRadius: "50%", background: "#fff", display: "inline-block" },
  iconBtn: { width: "36px", height: "36px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#94A3B8", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" },
  badge: { position: "absolute", top: "-4px", right: "-4px", background: "#EF4444", color: "#fff", fontSize: "10px", fontWeight: 600, width: "18px", height: "18px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" },
  ringingAlert: { background: "rgba(183,122,75,0.18)", border: "1px solid rgba(230,185,142,0.35)", borderRadius: "14px", padding: "14px 20px", marginBottom: "20px" },
  ringingContent: { display: "flex", alignItems: "center", gap: "12px" },
  ringingText: { color: "#F8FAFC", fontSize: "15px" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "16px", marginBottom: "26px" },
  statCard: { background: "rgba(255,249,242,0.09)", borderRadius: "16px", padding: "20px", textAlign: "center", borderBottom: "3px solid", boxShadow: "0 10px 26px rgba(18,12,8,.12)" },
  statValue: { display: "block", fontSize: "32px", fontWeight: 800, color: "#FFF9F2", marginTop: "4px" },
  statLabel: { display: "block", fontSize: "12px", color: "#D9C6B6", marginTop: "5px", letterSpacing: ".03em" },
  notificationDropdown: { background: "rgba(30, 30, 50, 0.95)", backdropFilter: "blur(10px)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", padding: "16px", marginBottom: "16px", maxHeight: "400px", overflowY: "auto" },
  notificationHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", color: "#F8FAFC", fontWeight: 600 },
  markAllRead: { background: "rgba(212,175,122,0.1)", border: "1px solid rgba(212,175,122,0.2)", color: "#D4AF7A", padding: "4px 12px", borderRadius: "6px", cursor: "pointer", fontSize: "12px" },
  noNotifications: { color: "#94A3B8", textAlign: "center", padding: "20px" },
  notificationItem: { display: "flex", gap: "12px", padding: "10px 12px", borderRadius: "8px", cursor: "pointer", marginBottom: "4px" },
  notificationIcon: { fontSize: "18px", color: "#D4AF7A", flexShrink: 0, marginTop: "2px" },
  notificationContent: { flex: 1 },
  notificationMessage: { color: "#F8FAFC", fontSize: "14px", margin: 0 },
  notificationTime: { color: "#94A3B8", fontSize: "11px" },
  tabs: { display: "flex", gap: "5px", background: "rgba(255,249,242,0.09)", borderRadius: "14px", padding: "5px", marginBottom: "26px", border: "1px solid rgba(255,255,255,.08)" },
  tabBtn: { flex: 1, padding: "12px 16px", borderRadius: "10px", border: "none", background: "transparent", color: "#D9C6B6", cursor: "pointer", fontSize: "14px", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", position: "relative" },
  tabActive: { background: "#FFF9F2", color: "#5B3824", boxShadow: "0 5px 15px rgba(0,0,0,.14)" },
  tabBadge: { background: "#B77A4B", color: "#fff", fontSize: "10px", fontWeight: 800, padding: "3px 8px", borderRadius: "10px", marginLeft: "4px" },
  section: { marginBottom: "20px" },
  sectionHeader: { display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" },
  sectionActions: { display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" },
  refreshOrdersBtn: { background: "rgba(255,249,242,0.12)", border: "1px solid rgba(230,185,142,0.25)", color: "#FFF9F2", padding: "6px 10px", borderRadius: "8px", cursor: "pointer", fontSize: "11px", fontWeight: 700 },
  sectionTitle: { fontSize: "20px", fontWeight: 800, color: "#FFF9F2", margin: 0, display: "flex", alignItems: "center", gap: "8px", fontFamily: "'Georgia', serif" },
  badgeCount: { background: "rgba(230,185,142,0.14)", color: "#E6B98E", padding: "4px 12px", borderRadius: "14px", fontSize: "12px", fontWeight: 800 },
  clearAllBtn: { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#EF4444", padding: "4px 12px", borderRadius: "6px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" },
  callsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "18px" },
  callCard: { background: "rgba(255,249,242,0.1)", borderRadius: "18px", padding: "22px", border: "1px solid rgba(230,185,142,0.18)", boxShadow: "0 12px 28px rgba(18,12,8,.13)" },
  callTableNumber: { display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" },
  callHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" },
  callTime: { color: "#D9C6B6", fontSize: "13px" },
  callStatus: { background: "rgba(184,103,67,0.22)", color: "#F0B18F", padding: "4px 10px", borderRadius: "12px", fontSize: "12px", fontWeight: 700 },
  callMessage: { color: "#F0E2D6", fontSize: "14px", marginBottom: "18px", lineHeight: 1.5 },
  acceptCallBtn: { width: "100%", padding: "11px", borderRadius: "10px", border: "none", background: "#8C542F", color: "#FFF9F2", fontWeight: 800, cursor: "pointer", fontSize: "14px" },
  callFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px", fontSize: "13px", color: "#94A3B8" },
  deleteCallBtn: { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#EF4444", padding: "4px 10px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" },
  emptyState: { textAlign: "center", padding: "40px 20px" },
  emptyIcon: { fontSize: "48px", marginBottom: "12px" },
  emptyTitle: { fontSize: "20px", fontWeight: 600, color: "#F8FAFC", marginBottom: "8px" },
  emptyText: { color: "#94A3B8", fontSize: "14px" },
  ordersGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "18px" },
  orderCard: { background: "rgba(255,249,242,0.1)", borderRadius: "18px", padding: "20px", border: "1px solid rgba(230,185,142,0.18)", boxShadow: "0 12px 28px rgba(18,12,8,.13)" },
  orderHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" },
  orderId: { color: "#E6B98E", fontWeight: 800, fontSize: "17px" },
  orderTable: { color: "#D9C6B6", fontSize: "13px" },
  orderStatus: { background: "rgba(148,163,184,0.2)", color: "#F0E2D6", padding: "4px 10px", borderRadius: "10px", fontSize: "11px", fontWeight: 600, textTransform: "capitalize" },
  orderCustomer: { display: "flex", flexWrap: "wrap", gap: "6px 12px", marginBottom: "12px", color: "#D9C6B6", fontSize: "12px" },
  orderItems: { display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "12px" },
  orderItem: { background: "rgba(255,249,242,0.1)", padding: "5px 10px", borderRadius: "8px", color: "#F0E2D6", fontSize: "13px" },
  orderFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" },
  orderActions: { display: "flex", gap: "8px", alignItems: "center" },
  orderTotal: { color: "#FFF9F2", fontWeight: 800, fontSize: "16px" },
  paymentStatus: { color: "#CBD5E1", fontSize: "11px" },
  orderAssignmentNotice: { color: "#F0B18F", fontSize: "11px" },
  orderError: { color: "#FCA5A5", background: "rgba(127,29,29,.28)", border: "1px solid rgba(248,113,113,.35)", padding: "10px 12px", borderRadius: "8px", margin: "0 0 14px" },
  orderNotice: { color: "#6EE7B7", background: "rgba(6,78,59,.28)", border: "1px solid rgba(52,211,153,.3)", padding: "10px 12px", borderRadius: "8px", margin: "0 0 14px" },
  acceptOrderBtn: { padding: "8px 16px", borderRadius: "9px", border: "none", background: "#8C542F", color: "#FFF9F2", cursor: "pointer", fontSize: "13px", fontWeight: 800 },
  cancelOrderBtn: { padding: "8px 12px", borderRadius: "9px", border: "1px solid rgba(239,68,68,.4)", background: "rgba(127,29,29,.28)", color: "#FCA5A5", cursor: "pointer", fontSize: "12px", fontWeight: 700 },
  selectorCard: { maxWidth: "460px", margin: "70px auto", background: "rgba(36, 26, 20, 0.9)", backdropFilter: "blur(14px)", borderRadius: "22px", padding: "36px", border: "1px solid rgba(230,185,142,0.2)", boxShadow: "0 24px 60px rgba(0,0,0,.24)" },
  selectorHeader: { textAlign: "center", marginBottom: "24px" },
  selectorLogo: { marginBottom: "12px" },
  selectorTitle: { color: "#FFF9F2", fontSize: "28px", fontWeight: 700, marginBottom: "6px", fontFamily: "'Georgia', serif" },
  selectorSubtitle: { color: "#D9C6B6", fontSize: "14px" },
  selectorList: { maxHeight: "400px", overflowY: "auto" },
  selectorItem: { width: "100%", display: "flex", alignItems: "center", gap: "14px", padding: "14px 16px", background: "rgba(255,249,242,0.08)", border: "1px solid rgba(230,185,142,0.15)", borderRadius: "12px", cursor: "pointer", marginBottom: "10px", color: "#FFF9F2" },
  selectorAvatar: { width: "44px", height: "44px", borderRadius: "14px", background: "linear-gradient(135deg,#D09A67,#8C542F)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", color: "#FFF9F2", flexShrink: 0 },
  selectorInfo: { flex: 1, textAlign: "left" },
  selectorName: { display: "block", fontWeight: 500, fontSize: "15px" },
  selectorRole: { display: "block", fontSize: "12px", color: "#D9C6B6" },
  selectorBack: { width: "100%", marginTop: "14px", padding: "11px", borderRadius: "10px", border: "1px solid rgba(230,185,142,0.2)", background: "transparent", color: "#D9C6B6", cursor: "pointer", fontSize: "14px" },
  loadingContainer: { minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0B0B0D" },
  loadingSpinner: { width: "40px", height: "40px", border: "3px solid rgba(212,175,122,0.1)", borderTop: "3px solid #D4AF7A", borderRadius: "50%", animation: "spin 1s linear infinite" },
  loadingText: { color: "#94A3B8", marginTop: "16px", fontSize: "14px" },
  errorCard: { maxWidth: "400px", margin: "80px auto", textAlign: "center", padding: "32px", background: "rgba(30, 30, 50, 0.9)", borderRadius: "16px", border: "1px solid rgba(255,255,255,0.05)" },
  errorTitle: { color: "#F8FAFC", fontSize: "24px", marginBottom: "8px" },
  errorText: { color: "#94A3B8", fontSize: "14px", marginBottom: "20px" },
  homeBtn: { padding: "10px 24px", borderRadius: "8px", border: "none", background: "#D4AF7A", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: "14px" },
  qrOverlay: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999 },
  qrModal: { background: "rgba(30, 30, 50, 0.95)", borderRadius: "16px", padding: "32px", maxWidth: "400px", width: "90%", border: "1px solid rgba(255,255,255,0.05)" },
  qrHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" },
  qrTitle: { color: "#F8FAFC", fontSize: "18px", fontWeight: 600, margin: 0 },
  qrClose: { background: "rgba(255,255,255,0.05)", border: "none", color: "#94A3B8", width: "32px", height: "32px", borderRadius: "50%", cursor: "pointer", fontSize: "18px", display: "flex", alignItems: "center", justifyContent: "center" },
  qrBody: { textAlign: "center" },
  qrCodeContainer: { display: "flex", justifyContent: "center", marginBottom: "16px", background: "#fff", padding: "16px", borderRadius: "8px" },
  qrName: { color: "#F8FAFC", fontSize: "18px", fontWeight: 600, marginBottom: "4px" },
  qrId: { color: "#94A3B8", fontSize: "14px", marginBottom: "4px" },
  qrHint: { color: "#64748B", fontSize: "12px", marginBottom: "16px" },
  qrCopyBtn: { padding: "8px 24px", borderRadius: "8px", border: "1px solid rgba(212,175,122,0.2)", background: "rgba(212,175,122,0.05)", color: "#D4AF7A", cursor: "pointer", fontSize: "14px" },
};