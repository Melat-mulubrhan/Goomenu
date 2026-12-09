import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { QRCodeCanvas } from 'qrcode.react';
import { BACKEND, readApiJson } from '../lib/config';

export default function RealAttendanceQR() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [scannerActive, setScannerActive] = useState(false);
  const [message, setMessage] = useState('');
  const [staffList, setStaffList] = useState([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [cameraStream, setCameraStream] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);

  useEffect(() => {
    let active = true;
    fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`)
      .then(readApiJson)
      .then((data) => {
        if (!active) return;
        if (!data.success || !Array.isArray(data.staff)) throw new Error(data.message || 'Staff list could not be loaded.');
        setStaffList(data.staff);
      })
      .catch((error) => {
        if (active) setMessage(error.message || 'Staff list could not be loaded.');
      });
    return () => { active = false; };
  }, [restaurantId]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setCameraStream(stream);
      setScannerActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsScanning(true);
      scanQRCode();
      setMessage('📷 Scanning for QR code...');
    } catch (error) {
      console.error('Camera error:', error);
      alert('Unable to access camera. Please allow camera permissions.');
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setScannerActive(false);
    setIsScanning(false);
    setMessage('');
  };

  const scanQRCode = () => {
    if (!isScanning || !videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const video = videoRef.current;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
     
      try {
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          setIsScanning(false);
          handleQRData(code.data);
          return;
        }
      } catch (error) {
        console.log('QR scan error:', error);
      }
    }

    if (isScanning) {
      requestAnimationFrame(scanQRCode);
    }
  };

  const handleQRData = (scannedData) => {
    try {
      const data = JSON.parse(scannedData);
     
      if (data.type === 'attendance' &&
          String(data.restaurantId) === String(restaurantId) &&
          staffList.some((staff) => String(staff.id) === String(data.staffId))) {
        stopCamera();
        const staffName = staffList.find((staff) => String(staff.id) === String(data.staffId))?.name;
        setMessage(`✅ QR accepted${staffName ? ` for ${staffName}` : ''}. Verify your staff PIN.`);
        setIsSuccess(true);
        setScanResult('success');
        playSuccessSound();
        setTimeout(() => {
          navigate(`/attendance/login/${encodeURIComponent(restaurantId)}?staffId=${encodeURIComponent(data.staffId)}`);
        }, 600);
        return;
      }
      setMessage('❌ Staff QR code is invalid or belongs to another restaurant.');
      setScanResult('error');
    } catch (error) {
      setMessage('❌ Invalid QR code. Please use the attendance QR code.');
      setScanResult('error');
      setTimeout(() => {
        setMessage('📷 Scanning for QR code...');
        setScanResult(null);
        setIsScanning(true);
        scanQRCode();
      }, 2000);
    }
  };

  const playSuccessSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
     
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(523, audioCtx.currentTime);
      oscillator.frequency.setValueAtTime(659, audioCtx.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(783, audioCtx.currentTime + 0.2);
     
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
     
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.4);
    } catch (e) {
      console.log('Sound error:', e);
    }
  };

  // Generate QR for a staff member (for printing)
  const generateStaffQR = (staffId, staffName) => {
    const qrData = {
      type: 'attendance',
      staffId: staffId,
      staffName: staffName,
      restaurantId: restaurantId,
      timestamp: new Date().toISOString(),
      action: 'check-in'
    };
    return JSON.stringify(qrData);
  };

  // QR Code URL for the page itself
  

  return (
    <div style={styles.container}>
      {/* Background */}
      <div style={styles.bgImage}></div>
      <div style={styles.bgOverlay}></div>

      <div style={styles.content}>
        <div style={styles.card}>
          <div style={styles.header}>
            <h1 style={styles.title}>
              <i className="bi bi-qr-code-scan" style={{ marginRight: '10px' }}></i>
              QR Attendance
            </h1>
            <p style={styles.subtitle}>
              {scannerActive ? '📷 Camera active - scan your QR code' : '📱 Tap "Start Scanning" to check in'}
            </p>
          </div>

          {/* Scanner View */}
          {scannerActive ? (
            <div style={styles.scannerContainer}>
              <div style={styles.videoWrapper}>
                <video
                  ref={videoRef}
                  style={styles.video}
                  muted
                  playsInline
                  autoPlay
                />
                <canvas ref={canvasRef} style={styles.canvas} />
               
                {/* Scanning Overlay */}
                <div style={styles.scanOverlay}>
                  <div style={styles.scanFrame}>
                    <div style={styles.cornerTL}></div>
                    <div style={styles.cornerTR}></div>
                    <div style={styles.cornerBL}></div>
                    <div style={styles.cornerBR}></div>
                  </div>
                  <div style={styles.scanLine}></div>
                </div>
              </div>

              {/* Message */}
              <div style={{
                ...styles.messageBox,
                ...(isSuccess ? styles.messageSuccess :
                   scanResult === 'error' ? styles.messageError : {})
              }}>
                {message}
              </div>

              {/* Stop Button */}
              <button
                onClick={stopCamera}
                style={styles.stopBtn}
              >
                <i className="bi bi-x-circle"></i> Stop Scanning
              </button>
            </div>
          ) : (
            <>
              {/* Start Scanning Button */}
              <button
                onClick={startCamera}
                style={styles.scanBtn}
              >
                <i className="bi bi-camera"></i> Start Scanning
              </button>

              <p style={styles.hintText}>
                Point camera at the QR code on the door or staff badge
              </p>
            </>
          )}

          {/* Staff QR Codes - for printing */}
          {!scannerActive && staffList.length > 0 && (
            <div style={styles.staffQRSection}>
              <p style={styles.staffQRTitle}>
                <i className="bi bi-people"></i> Staff QR Codes (Print these)
              </p>
              <div style={styles.staffQRGrid}>
                {staffList.map((staff) => {
                  const qrData = generateStaffQR(staff.id, staff.name);
                  return (
                    <div key={staff.id} style={styles.staffQRCard}>
                      <div style={styles.staffQRBox}>
                        <QRCodeCanvas
                          value={qrData}
                          size={80}
                          level="L"
                          includeMargin={false}
                        />
                      </div>
                      <div style={styles.staffQRName}>{staff.name}</div>
                      <div style={styles.staffQRRole}>{staff.role}</div>
                      <button
                        style={styles.downloadQRBtn}
                        onClick={() => {
                          const canvas = document.querySelector(`#qr-${staff.id}`);
                          if (canvas) {
                            const link = document.createElement('a');
                            link.download = `${staff.name}-qr.png`;
                            link.href = canvas.toDataURL();
                            link.click();
                          }
                        }}
                      >
                        <i className="bi bi-download"></i> Download
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Back Button */}
          <button
            onClick={() => navigate(`/owner/${restaurantId}`)}
            style={styles.backBtn}
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scanMove {
          0% { top: 10%; }
          50% { top: 85%; }
          100% { top: 10%; }
        }
        @keyframes pulse {
          0% { opacity: 0.3; }
          50% { opacity: 1; }
          100% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}

// ============================================================
// STYLES
// ============================================================
const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    fontFamily: "'Inter', -apple-system, sans-serif",
    padding: '20px',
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
    backgroundRepeat: 'no-repeat',
    filter: 'saturate(0.7) brightness(0.45)',
    zIndex: 0,
  },
  bgOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(11,11,13,0.85)',
    zIndex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    maxWidth: '600px',
  },
  card: {
    background: 'rgba(30,41,59,0.9)',
    backdropFilter: 'blur(20px)',
    borderRadius: '24px',
    padding: '32px',
    border: '1px solid rgba(255,255,255,0.05)',
    boxShadow: '0 24px 80px rgba(0,0,0,0.4)',
    animation: 'fadeIn 0.5s ease',
  },
  header: {
    textAlign: 'center',
    marginBottom: '24px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 700,
    color: '#F8FAFC',
    marginBottom: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: '14px',
    margin: 0,
  },
  scannerContainer: {
    marginBottom: '16px',
  },
  videoWrapper: {
    position: 'relative',
    width: '100%',
    maxWidth: '400px',
    margin: '0 auto',
    borderRadius: '12px',
    overflow: 'hidden',
    background: '#000',
    aspectRatio: '4/3',
  },
  video: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transform: 'scaleX(-1)',
  },
  canvas: {
    display: 'none',
  },
  scanOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  scanFrame: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '200px',
    height: '200px',
    border: '2px solid rgba(37,99,235,0.5)',
    borderRadius: '12px',
    boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)',
  },
  cornerTL: {
    position: 'absolute',
    top: '-2px',
    left: '-2px',
    width: '20px',
    height: '20px',
    borderTop: '4px solid #2563EB',
    borderLeft: '4px solid #2563EB',
    borderRadius: '4px 0 0 0',
  },
  cornerTR: {
    position: 'absolute',
    top: '-2px',
    right: '-2px',
    width: '20px',
    height: '20px',
    borderTop: '4px solid #2563EB',
    borderRight: '4px solid #2563EB',
    borderRadius: '0 4px 0 0',
  },
  cornerBL: {
    position: 'absolute',
    bottom: '-2px',
    left: '-2px',
    width: '20px',
    height: '20px',
    borderBottom: '4px solid #2563EB',
    borderLeft: '4px solid #2563EB',
    borderRadius: '0 0 0 4px',
  },
  cornerBR: {
    position: 'absolute',
    bottom: '-2px',
    right: '-2px',
    width: '20px',
    height: '20px',
    borderBottom: '4px solid #2563EB',
    borderRight: '4px solid #2563EB',
    borderRadius: '0 0 4px 0',
  },
  scanLine: {
    position: 'absolute',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '180px',
    height: '2px',
    background: 'linear-gradient(90deg, transparent, #2563EB, transparent)',
    animation: 'scanMove 2s ease-in-out infinite',
    boxShadow: '0 0 20px rgba(37,99,235,0.5)',
  },
  messageBox: {
    marginTop: '12px',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: 500,
    textAlign: 'center',
    color: '#94A3B8',
  },
  messageSuccess: {
    background: 'rgba(16,185,129,0.1)',
    color: '#10B981',
    border: '1px solid rgba(16,185,129,0.1)',
  },
  messageError: {
    background: 'rgba(239,68,68,0.1)',
    color: '#EF4444',
    border: '1px solid rgba(239,68,68,0.1)',
  },
  scanBtn: {
    width: '100%',
    padding: '16px',
    borderRadius: '12px',
    border: 'none',
    background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
    color: '#FFFFFF',
    fontSize: '18px',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    boxShadow: '0 4px 16px rgba(37,99,235,0.3)',
    marginBottom: '12px',
  },
  stopBtn: {
    width: '100%',
    padding: '12px',
    borderRadius: '12px',
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'transparent',
    color: '#EF4444',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    marginTop: '8px',
  },
  hintText: {
    color: '#64748B',
    fontSize: '13px',
    textAlign: 'center',
    marginBottom: '16px',
  },
  staffQRSection: {
    marginTop: '16px',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    paddingTop: '16px',
  },
  staffQRTitle: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#94A3B8',
    marginBottom: '12px',
  },
  staffQRGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
    gap: '12px',
    maxHeight: '300px',
    overflowY: 'auto',
  },
  staffQRCard: {
    background: 'rgba(255,255,255,0.03)',
    borderRadius: '12px',
    padding: '12px',
    textAlign: 'center',
    border: '1px solid rgba(255,255,255,0.05)',
  },
  staffQRBox: {
    background: '#FFFFFF',
    padding: '8px',
    borderRadius: '8px',
    display: 'inline-block',
    marginBottom: '6px',
  },
  staffQRName: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#F8FAFC',
  },
  staffQRRole: {
    fontSize: '10px',
    color: '#64748B',
  },
  downloadQRBtn: {
    marginTop: '6px',
    padding: '4px 12px',
    borderRadius: '4px',
    border: '1px solid #2563EB',
    background: 'transparent',
    color: '#2563EB',
    fontSize: '10px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  backBtn: {
    marginTop: '16px',
    background: 'none',
    border: 'none',
    color: '#64748B',
    cursor: 'pointer',
    fontSize: '14px',
    padding: '8px',
    width: '100%',
    textAlign: 'center',
    transition: 'color 0.2s ease',
    fontFamily: "'Inter', sans-serif",
  },
};
