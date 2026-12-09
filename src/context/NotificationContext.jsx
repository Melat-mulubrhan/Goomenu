 
import  {
  useState,
  useEffect,
  useRef,
  useCallback
} from 'react';
import NotificationContext from './NotificationContextState';

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      console.error('Stored notifications could not be loaded:', error);
      return [];
    }
  });
  const [unreadCount, setUnreadCount] = useState(() =>
    notifications.filter((notification) => !notification.read).length
  );
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem('notification-sound-enabled') !== 'false';
  });
  const [selectedSound, setSelectedSound] = useState(() => {
    return localStorage.getItem('notification-sound-type') || 'order';
  });
  const [audioReady, setAudioReady] = useState(false);
 
  const audioContextRef = useRef(null);
  const activeAudioSources = useRef([]);
  const isSoundPlayingRef = useRef(false);
  const activeBrowserNotifications = useRef({});
 
  const swRegistrationRef = useRef(null);
 
  const activeNotificationIds = useRef(new Set());
  const acceptedNotificationIds = useRef(new Set());
  const notificationTimers = useRef({});
  const ACCEPTED_STORAGE_KEY = 'menunova-accepted-notifications';
 
  const createNotificationId = (type, data = {}) => {
    const existingId = data.orderId || data.callId || data.table || data.id;
    if (existingId !== undefined && existingId !== null) {
      return `${type}-${String(existingId)}`;
    }
    return `notif-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  };
 
  const isNotificationAccepted = (notificationId) => {
    if (!notificationId) return false;
    if (acceptedNotificationIds.current.has(notificationId)) {
      return true;
    }
    try {
      const stored = JSON.parse(localStorage.getItem(ACCEPTED_STORAGE_KEY) || '[]');
      if (Array.isArray(stored) && stored.includes(notificationId)) {
        acceptedNotificationIds.current.add(notificationId);
        return true;
      }
    } catch (error) {
      console.error('Error checking accepted notification:', error);
    }
    return false;
  };
 
  const markNotificationAccepted = (notificationId) => {
    if (!notificationId) return;
    acceptedNotificationIds.current.add(notificationId);
    try {
      const stored = JSON.parse(localStorage.getItem(ACCEPTED_STORAGE_KEY) || '[]');
      const updated = Array.isArray(stored) ? stored : [];
      if (!updated.includes(notificationId)) {
        updated.push(notificationId);
      }
      localStorage.setItem(ACCEPTED_STORAGE_KEY, JSON.stringify(updated.slice(-300)));
    } catch (error) {
      console.error('Error saving accepted notification:', error);
    }
  };
 
  const stopAllSounds = useCallback(() => {
    activeAudioSources.current.forEach((source) => {
      try {
        source.stop();
      } catch (error) { console.warn('Notification operation failed:', error); }
    });
    activeAudioSources.current = [];
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch (error) { console.warn('Notification operation failed:', error); }
      audioContextRef.current = null;
    }
    isSoundPlayingRef.current = false;
    console.log('🔇 All sounds stopped!');
  }, []);
 
  const createAudioContext = () => {
    stopAllSounds();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }
    const context = new AudioContextClass();
    audioContextRef.current = context;
    return context;
  };
 
  const playOrderSound = (notificationId) => {
    if (!soundEnabled) return false;
    if (notificationId && isNotificationAccepted(notificationId)) {
      return false;
    }
    if (isSoundPlayingRef.current) {
      return false;
    }

    try {
      isSoundPlayingRef.current = true;
      const ctx = createAudioContext();
      if (!ctx) {
        isSoundPlayingRef.current = false;
        return false;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.setValueAtTime(1000, ctx.currentTime + 0.1);
      osc.frequency.setValueAtTime(1200, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);

      activeAudioSources.current.push(osc);

      setTimeout(() => {
        try { ctx.close(); } catch (error) { console.warn('Notification operation failed:', error); }
        if (audioContextRef.current === ctx) {
          audioContextRef.current = null;
        }
        activeAudioSources.current = [];
        isSoundPlayingRef.current = false;
      }, 500);

      return true;
    } catch (error) {
      console.warn('Order sound playback failed:', error);
      isSoundPlayingRef.current = false;
      activeAudioSources.current = [];
      return false;
    }
  };
 
  const playCallSound = (notificationId) => {
    if (!soundEnabled) return false;
    if (notificationId && isNotificationAccepted(notificationId)) {
      stopAllSounds();
      return false;
    }
    if (isSoundPlayingRef.current) {
      return false;
    }

    try {
      isSoundPlayingRef.current = true;
      const ctx = createAudioContext();
      if (!ctx) {
        isSoundPlayingRef.current = false;
        return false;
      }

      // FIRST BEEP
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = 'sine';
      osc1.frequency.value = 880;
      gain1.gain.setValueAtTime(0.7, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.2);
      activeAudioSources.current.push(osc1);

      // SECOND BEEP
      setTimeout(() => {
        if (isNotificationAccepted(notificationId)) {
          stopAllSounds();
          return;
        }
        if (!audioContextRef.current || audioContextRef.current !== ctx) {
          return;
        }
        try {
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.type = 'sine';
          osc2.frequency.value = 660;
          gain2.gain.setValueAtTime(0.7, ctx.currentTime);
          gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
          osc2.start(ctx.currentTime);
          osc2.stop(ctx.currentTime + 0.3);
          activeAudioSources.current.push(osc2);
        } catch (error) { console.warn('Notification operation failed:', error); }
      }, 150);

      setTimeout(() => {
        try { ctx.close(); } catch (error) { console.warn('Notification operation failed:', error); }
        if (audioContextRef.current === ctx) {
          audioContextRef.current = null;
        }
        activeAudioSources.current = [];
        isSoundPlayingRef.current = false;
      }, 600);

      return true;
    } catch (error) {
      console.warn('Call sound playback failed:', error);
      isSoundPlayingRef.current = false;
      activeAudioSources.current = [];
      return false;
    }
  };
 
  const playSound = async (type = 'order', notificationId = null) => {
    if (!soundEnabled) return false;
    if (notificationId && isNotificationAccepted(notificationId)) {
      stopAllSounds();
      return false;
    }
    if (type === 'call') {
      return playCallSound(notificationId);
    }
    if (type === 'order') {
      return playOrderSound(notificationId);
    }
    return false;
  };
 
  const removeNotification = (notificationId) => {
    setNotifications((prev) => {
      const exists = prev.some((notif) => notif.id === notificationId);
      if (exists) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
      return prev.filter((notif) => notif.id !== notificationId);
    });
    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      const updated = stored.filter((notif) => notif.id !== notificationId);
      localStorage.setItem('waiter-notifications', JSON.stringify(updated));
    } catch (error) { console.warn('Notification operation failed:', error); }
  }; 
  const acceptNotification = (notificationId, type = 'order') => {
    if (!notificationId) return false;

    // STOP SOUND FIRST
    stopAllSounds();

    // Mark accepted permanently
    markNotificationAccepted(notificationId);

    // Remove active ID
    activeNotificationIds.current.delete(notificationId);

    // Clear timer
    if (notificationTimers.current[notificationId]) {
      clearTimeout(notificationTimers.current[notificationId]);
      delete notificationTimers.current[notificationId];
    }

    // Close browser notification
    if (activeBrowserNotifications.current[notificationId]) {
      try {
        activeBrowserNotifications.current[notificationId].close();
      } catch (error) { console.warn('Notification operation failed:', error); }
      delete activeBrowserNotifications.current[notificationId];
    }

    // Close service worker notification
    if ('serviceWorker' in navigator && swRegistrationRef.current) {
      swRegistrationRef.current
        .getNotifications({ tag: notificationId })
        .then((browserNotifications) => {
          browserNotifications.forEach((notification) => {
            notification.close();
          });
        })
        .catch(() => {});
    }

    // Remove from app
    removeNotification(notificationId);

    console.log(`🛑 ${type} accepted. Sound stopped:`, notificationId);
    return true;
  };
 
  const showPhoneNotification = (title, body, data = {}, type = 'order') => {
    const notificationId = createNotificationId(type, data);

    // Block accepted notification forever
    if (isNotificationAccepted(notificationId)) {
      stopAllSounds();
      console.log('🛑 Accepted notification blocked:', notificationId);
      return null;
    }

    // Block duplicate active notification
    if (activeNotificationIds.current.has(notificationId)) {
      console.log('🔇 Duplicate notification blocked:', notificationId);
      return null;
    }

    // Mark active before sound
    activeNotificationIds.current.add(notificationId);

    // Play sound ONCE
    if (type === 'order' || type === 'call') {
      playSound(type, notificationId);
    }

    // Browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const options = {
          body,
          icon: '/icon-192.png',
          badge: '/badge-72.png',
          vibrate: [200, 100, 200],
          requireInteraction: true,
          tag: notificationId,
          data: {
            ...data,
            type,
            notificationId
          },
          actions: [
            {
              action: 'accept',
              title: type === 'call' ? '✅ Accept Call' : '✅ Accept Order'
            },
            {
              action: 'dismiss',
              title: '✖ Dismiss'
            }
          ]
        };

        const notification = new Notification(title, options);

        activeBrowserNotifications.current[notificationId] = notification;

        notification.onclick = () => {
          notification.close();
        };
      } catch (error) {
        console.log('Browser notification error:', error);
      }
    } else {
      tryShowServiceWorkerNotification(title, body, data, type, notificationId);
    }

    // Remove active lock after 15 seconds
    notificationTimers.current[notificationId] = setTimeout(() => {
      activeNotificationIds.current.delete(notificationId);
      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === notificationId
            ? { ...notification, read: true }
            : notification
        )
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      delete notificationTimers.current[notificationId];
    }, 15000);

    return notificationId;
  };
 
  const tryShowServiceWorkerNotification = (title, body, data, type, notificationId) => {
    if (!('serviceWorker' in navigator) || !swRegistrationRef.current) {
      return;
    }
    try {
      swRegistrationRef.current.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        vibrate: [200, 100, 200],
        requireInteraction: true,
        tag: notificationId,
        data: {
          ...data,
          type,
          notificationId
        },
        actions: [
          {
            action: 'accept',
            title: type === 'call' ? '✅ Accept Call' : '✅ Accept Order'
          },
          {
            action: 'dismiss',
            title: '✖ Dismiss'
          }
        ]
      });
    } catch (error) {
      console.log('Service Worker notification error:', error);
    }
  };
 
  const sendNotification = async (title, message, type = 'info', data = {}) => {
    const notificationId = createNotificationId(type, data);

    if (isNotificationAccepted(notificationId)) {
      stopAllSounds();
      console.log('🛑 Previously accepted notification blocked:', notificationId);
      return null;
    }

    if (activeNotificationIds.current.has(notificationId)) {
      console.log('🔇 Duplicate notification blocked:', notificationId);
      return null;
    }

    const shownId = showPhoneNotification(title, message, data, type);
    if (!shownId) {
      return null;
    }

    const notification = {
      id: shownId,
      title,
      message,
      type,
      data,
      timestamp: new Date().toISOString(),
      read: false,
      accepted: false
    };

    setNotifications((prev) => [notification, ...prev]);
    setUnreadCount((count) => count + 1);

    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      const updated = [
        notification,
        ...stored.filter((item) => item.id !== notification.id)
      ].slice(0, 50);
      localStorage.setItem('waiter-notifications', JSON.stringify(updated));
    } catch (error) { console.warn('Notification operation failed:', error); }

    return notification;
  };
 
  const acceptOrder = (orderId) => {
    if (!orderId) return false;
    const notificationId = createNotificationId('order', { orderId });
    return acceptNotification(notificationId, 'order');
  };
 
  const acceptCall = (callId) => {
    if (!callId) return false;
    const notificationId = createNotificationId('call', { callId });
    return acceptNotification(notificationId, 'call');
  };
 
  const subscribeToPush = useCallback(async () => {
    if (!('serviceWorker' in navigator)) {
      setIsSubscribed(true);
      return true;
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      swRegistrationRef.current = registration;
      setIsSubscribed(true);
      return true;
    } catch (error) {
      console.log('Push subscription failed:', error);
      setIsSubscribed(true);
      return true;
    }
  }, []);
 
  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      return false;
    }
    if (Notification.permission === 'granted') {
      setIsPermissionGranted(true);
      await subscribeToPush();
      return true;
    }
    if (Notification.permission === 'denied') {
      setIsPermissionGranted(false);
      return false;
    }
    try {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';
      setIsPermissionGranted(granted);
      if (granted) {
        await subscribeToPush();
      }
      return granted;
    } catch (error) {
      console.warn('Notification permission request failed:', error);
      return false;
    }
  }, [subscribeToPush]);
 
  const toggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    localStorage.setItem('notification-sound-enabled', String(newState));
    if (!newState) {
      stopAllSounds();
    }
  }; 
  const changeSound = (type) => {
    setSelectedSound(type);
    localStorage.setItem('notification-sound-type', type);
  };
 
  const testAllSounds = async () => {
    await playSound('order', 'test-order');
    setTimeout(() => {
      playSound('call', 'test-call');
    }, 1000);
  };
 
  const markAsRead = (id) => {
    let wasUnread = false;
    setNotifications((prev) =>
      prev.map((notification) => {
        if (notification.id === id && !notification.read) {
          wasUnread = true;
          return { ...notification, read: true };
        }
        return notification;
      })
    );
    if (wasUnread) {
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      const updated = stored.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification
      );
      localStorage.setItem('waiter-notifications', JSON.stringify(updated));
    } catch (error) { console.warn('Notification operation failed:', error); }
  };
 
  const markAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((notification) => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      const updated = stored.map((notification) => ({ ...notification, read: true }));
      localStorage.setItem('waiter-notifications', JSON.stringify(updated));
    } catch (error) { console.warn('Notification operation failed:', error); }
  };
 
  const clearAll = () => {
    setNotifications([]);
    setUnreadCount(0);
    localStorage.setItem('waiter-notifications', JSON.stringify([]));
    activeNotificationIds.current.clear();
    Object.values(notificationTimers.current).forEach((timer) => {
      clearTimeout(timer);
    });
    notificationTimers.current = {};
    stopAllSounds();
  };

  const loadNotifications = () => {
    try {
      const stored = JSON.parse(localStorage.getItem('waiter-notifications') || '[]');
      const loaded = Array.isArray(stored) ? stored : [];
      setNotifications(loaded);
      setUnreadCount(loaded.filter((notification) => !notification.read).length);
    } catch (error) {
      console.error('Stored notifications could not be loaded:', error);
      setNotifications([]);
      setUnreadCount(0);
    }
  };
 
  useEffect(() => {
    try {
      const savedAccepted = JSON.parse(localStorage.getItem(ACCEPTED_STORAGE_KEY) || '[]');
      if (Array.isArray(savedAccepted)) {
        acceptedNotificationIds.current = new Set(savedAccepted);
      }
    } catch (error) {
      acceptedNotificationIds.current = new Set();
    }

    requestPermission();
    const audioReadyTimer = setTimeout(() => setAudioReady(true), 0);

    return () => {
      clearTimeout(audioReadyTimer);
      Object.values(notificationTimers.current).forEach((timer) => {
        clearTimeout(timer);
      });
      notificationTimers.current = {};
      stopAllSounds();
    };
  }, [requestPermission, stopAllSounds]);
 
  const value = {
    notifications,
    unreadCount,
    isPermissionGranted,
    isSubscribed,
    soundEnabled,
    selectedSound,
    audioReady,

    sendNotification,
    acceptNotification,
    acceptOrder,
    acceptCall,
    stopAllSounds,  

    markAsRead,
    markAllAsRead,
    clearAll,
    loadNotifications,

    requestPermission,
    subscribeToPush,

    playSound,
    toggleSound,
    changeSound,
    testAllSounds,
    showPhoneNotification
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
} 
