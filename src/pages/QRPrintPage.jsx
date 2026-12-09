import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { BACKEND, getAppOrigin } from '../lib/config';

const QRPrintPage = () => {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState(null);
  const [qrValue, setQrValue] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    let active = true;
    const loadRestaurant = async () => {
      try {
        const response = await fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`);
        const data = await response.json();
        if (!response.ok || !data?.id) {
          throw new Error(data?.message || 'Restaurant not found.');
        }
        if (!active) return;
        setRestaurant(data);
        const qrData = JSON.stringify({
          type: 'attendance',
          requiresEyeVerification: true,
          restaurantId,
          version: '2.0',
        });
        setQrValue(`${getAppOrigin()}/attendance/scan?data=${encodeURIComponent(qrData)}`);
        setLoadError('');
      } catch (error) {
        if (!active) return;
        console.error('Entrance QR restaurant load failed:', error);
        setRestaurant(null);
        setQrValue('');
        setLoadError(error.message || 'Restaurant data could not be loaded.');
      }
    };
    loadRestaurant();
    return () => {
      active = false;
    };
  }, [restaurantId]);

  const handlePrint = () => {
    if (qrValue) window.print();
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>📋 Entrance QR Code</h1>
        <p style={styles.subtitle}>{restaurant?.name || 'Restaurant'} • Staff Attendance Check-in</p>
        {loadError && <p role="alert" style={styles.error}>{loadError}</p>}
      </div>

      <div style={styles.qrContainer}>
        <div style={styles.qrWrapper}>
          {qrValue && (
            <QRCodeCanvas
              value={qrValue}
              size={300}
              level="H"
              includeMargin
              bgColor="#ffffff"
              fgColor="#0F172A"
            />
          )}
        </div>
        <div style={styles.qrInfo}>
          <p style={styles.qrLabel}>📱 Scan with phone camera</p>
          <p style={styles.qrSubLabel}>Scan to open the staff attendance check-in page</p>
        </div>
      </div>

      <div style={styles.instructions}>
        <h3 style={styles.instructionsTitle}>📌 How to use:</h3>
        <ol style={styles.instructionsList}>
          <li>🖨️ Print this page and place it at the entrance</li>
          <li>📱 Staff scan the QR code with their phone</li>
          <li>🔐 Enter your staff PIN to verify your account</li>
          <li>✅ Check in from the verified staff account</li>
        </ol>
      </div>

      <div style={styles.buttonContainer}>
        <button style={styles.printBtn} onClick={handlePrint} disabled={!qrValue}>
          🖨️ Print QR Code
        </button>
        <button style={styles.backBtn} onClick={() => navigate(-1)}>
          ← Back
        </button>
      </div>

      <div style={styles.footer}>
        <span style={styles.footerText}>
          {restaurant?.name || 'Restaurant'} • {new Date().toLocaleDateString()}
        </span>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          button { display: none !important; }
        }
      `}</style>
    </div>
  );
};

const styles = {
  container: {
    maxWidth: '500px',
    margin: '0 auto',
    padding: '30px 20px',
    fontFamily: "'Inter', -apple-system, sans-serif",
    textAlign: 'center',
  },
  header: {
    marginBottom: '24px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 800,
    margin: 0,
    color: '#0F172A',
  },
  subtitle: {
    fontSize: '14px',
    color: '#64748B',
    marginTop: '4px',
  },
  qrContainer: {
    background: '#FFFFFF',
    borderRadius: '20px',
    padding: '24px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
    border: '1px solid #E2E8F0',
    marginBottom: '20px',
  },
  qrWrapper: {
    display: 'flex',
    justifyContent: 'center',
    padding: '16px',
    background: '#FFFFFF',
    borderRadius: '12px',
  },
  qrInfo: {
    marginTop: '12px',
  },
  qrLabel: {
    fontSize: '16px',
    fontWeight: 600,
    color: '#0F172A',
    margin: 0,
  },
  qrSubLabel: {
    fontSize: '13px',
    color: '#64748B',
    margin: '4px 0 0',
  },
  instructions: {
    background: '#F8FAFC',
    borderRadius: '12px',
    padding: '16px 20px',
    border: '1px solid #E2E8F0',
    textAlign: 'left',
    marginBottom: '20px',
  },
  instructionsTitle: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#0F172A',
    margin: '0 0 8px 0',
  },
  instructionsList: {
    margin: 0,
    paddingLeft: '20px',
    fontSize: '13px',
    color: '#475569',
    lineHeight: 1.8,
  },
  buttonContainer: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  printBtn: {
    padding: '12px 28px',
    borderRadius: '10px',
    border: 'none',
    background: '#2563EB',
    color: '#FFFFFF',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  backBtn: {
    padding: '12px 28px',
    borderRadius: '10px',
    border: '1px solid #E2E8F0',
    background: 'transparent',
    color: '#64748B',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  footer: {
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: '1px solid #E2E8F0',
  },
  footerText: {
    fontSize: '12px',
    color: '#94A3B8',
  },
  error: {
    color: '#A33D32',
    fontSize: '13px',
  },
};

export default QRPrintPage;