import { useContext } from 'react';
import NotificationContext from './NotificationContextState';

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context) return context;

  console.warn('useNotifications called outside NotificationProvider');

  const fallbackNotification = (title, message, type = 'info', data = {}) => {
    const id = `fallback-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    if ((type === 'order' || type === 'call') && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notification = new Notification(title, {
          body: message,
          icon: '/icon-192.png',
          vibrate: [200, 100, 200]
        });
        setTimeout(() => notification.close(), 10000);
      } catch (error) {
        console.warn('Fallback browser notification failed:', error);
      }
    }
    return {
      id,
      title,
      message,
      type,
      data,
      timestamp: new Date().toISOString(),
      read: false,
      accepted: false
    };
  };

  return {
    notifications: [],
    unreadCount: 0,
    isPermissionGranted: typeof Notification !== 'undefined' && Notification.permission === 'granted',
    isSubscribed: false,
    soundEnabled: true,
    selectedSound: 'order',
    audioReady: false,
    sendNotification: fallbackNotification,
    acceptNotification: () => true,
    acceptOrder: () => true,
    acceptCall: () => true,
    stopAllSounds: () => {},
    markAsRead: () => {},
    markAllAsRead: () => {},
    clearAll: () => {},
    loadNotifications: () => {},
    requestPermission: async () => false,
    subscribeToPush: async () => false,
    playSound: () => false,
    toggleSound: () => {},
    changeSound: () => {},
    testAllSounds: () => {},
    showPhoneNotification: () => {}
  };
}
