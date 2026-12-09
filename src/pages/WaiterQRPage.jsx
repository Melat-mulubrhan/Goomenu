import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { BACKEND, readApiJson } from "../lib/config";

export default function WaiterQRPage() {
  const { restaurantId, waiterId } = useParams();
  const navigate = useNavigate();
  const [waiter, setWaiter] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
  let active = true;
  Promise.all([
    fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`).then(readApiJson),
    fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`).then(readApiJson),
  ]).then(([restaurantData, staffData]) => {
    if (!active) return;
    if (!staffData.success || !Array.isArray(staffData.staff)) throw new Error(staffData.message || 'Staff list could not be loaded.');
    setRestaurant(restaurantData);
    setWaiter(staffData.staff.find((member) => String(member.id) === String(waiterId)) || null);
  }).catch((error) => {
    console.error('Waiter QR data load failed:', error);
    if (active) {
      setRestaurant(null);
      setWaiter(null);
    }
  });
  return () => { active = false; };
}, [restaurantId, waiterId]);

  const waiterUrl = `${window.location.origin}/waiter/${restaurantId}/${waiterId}`;

  const copyLink = () => {
    navigator.clipboard.writeText(waiterUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={styles.container}>
      <div style={styles.bgImage}></div>
      <div style={styles.overlay}></div>
      <div style={styles.content}>
        <div style={styles.card}>
          <div style={styles.header}>
            <span style={styles.emoji}>👨‍🍳</span>
            <h1 style={styles.title}>Waiter QR Code</h1>
            <p style={styles.subtitle}>
              {restaurant?.name || 'Restaurant'} • {waiter?.name || 'Waiter'}
            </p>
          </div>
          
          <div style={styles.qrWrapper}>
            <QRCodeCanvas 
              value={waiterUrl} 
              size={220} 
              level="H" 
              includeMargin 
              bgColor="#FFFFFF" 
              fgColor="#0F172A" 
            />
          </div>
          
          <div style={styles.info}>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>👤 Waiter:</span>
              <span style={styles.infoValue}>{waiter?.name || 'N/A'}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>📋 Role:</span>
              <span style={styles.infoValue}>{waiter?.role || 'Waiter'}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>🔗 Link:</span>
              <span style={styles.infoLink}>{waiterUrl}</span>
            </div>
          </div>
          
          <div style={styles.actions}>
            <button style={styles.copyBtn} onClick={copyLink}>
              {copied ? '✅ Copied!' : '📋 Copy Link'}
            </button>
            <button style={styles.downloadBtn} onClick={() => {
              const canvas = document.querySelector('canvas');
              if (canvas) {
                const link = document.createElement('a');
                link.download = `${waiter?.name || 'waiter'}-qr.png`;
                link.href = canvas.toDataURL();
                link.click();
              }
            }}>
              💾 Download PNG
            </button>
            <button style={styles.backBtn} onClick={() => navigate(-1)}>
              ← Back
            </button>
          </div>
          
          <div style={styles.footer}>
            <p style={styles.footerText}>
              📱 Scan this QR with your phone to access the waiter dashboard
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    fontFamily: "'Inter', -apple-system, sans-serif",
    background: '#0F172A',
  },
  bgImage: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundImage: "url('/digital-menu.jpg')",
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    filter: 'saturate(0.7) brightness(0.45)',
    zIndex: 0,
  },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(11,11,13,0.75)',
    zIndex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    maxWidth: '480px',
  },
  card: {
    background: 'rgba(255,255,255,0.04)',
    backdropFilter: 'blur(20px)',
    borderRadius: '20px',
    padding: '32px',
    border: '1px solid rgba(255,255,255,0.07)',
    textAlign: 'center',
  },
  header: {
    marginBottom: '20px',
  },
  emoji: {
    fontSize: '48px',
    display: 'block',
    marginBottom: '4px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#F8FAFC',
    margin: '0 0 4px',
  },
  subtitle: {
    fontSize: '14px',
    color: '#94A3B8',
    margin: '0',
  },
  qrWrapper: {
    display: 'inline-block',
    padding: '16px',
    background: '#FFFFFF',
    borderRadius: '12px',
    marginBottom: '16px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  },
  info: {
    textAlign: 'left',
    padding: '12px 16px',
    background: 'rgba(255,255,255,0.03)',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#F8FAFC',
    marginBottom: '16px',
    border: '1px solid rgba(255,255,255,0.05)',
  },
  infoRow: {
    display: 'flex',
    padding: '4px 0',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  infoLabel: {
    width: '80px',
    color: '#94A3B8',
    flexShrink: 0,
  },
  infoValue: {
    color: '#F8FAFC',
    fontWeight: 500,
  },
  infoLink: {
    color: '#60A5FA',
    wordBreak: 'break-all',
    fontSize: '11px',
    flex: 1,
  },
  actions: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  copyBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
    color: '#FFFFFF',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '14px',
    flex: 1,
    minWidth: '100px',
  },
  downloadBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
    color: '#FFFFFF',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '14px',
    flex: 1,
    minWidth: '100px',
  },
  backBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'transparent',
    color: '#94A3B8',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '14px',
    flex: 1,
    minWidth: '100px',
  },
  footer: {
    marginTop: '16px',
    paddingTop: '12px',
    borderTop: '1px solid rgba(255,255,255,0.05)',
  },
  footerText: {
    fontSize: '12px',
    color: '#64748B',
    margin: 0,
  },
};