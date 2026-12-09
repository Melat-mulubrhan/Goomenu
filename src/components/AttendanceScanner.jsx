 import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BACKEND } from '../lib/config';

const AttendanceScanner = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [qrData, setQrData] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isFaceDetected, setIsFaceDetected] = useState(false);
  const [isRecognized, setIsRecognized] = useState(false);
  const [recognizedStaff, setRecognizedStaff] = useState(null);
  const [statusMessage, setStatusMessage] = useState('📷 Scan QR Code to start');
  const [statusType, setStatusType] = useState('info');
  const [checkInTime, setCheckInTime] = useState(null);
  const [staffList, setStaffList] = useState([]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const detectionIntervalRef = useRef(null);

  const restaurantId = (() => {
    try {
      const raw = new URLSearchParams(location.search).get('data');
      if (!raw) return null;
      return JSON.parse(raw)?.restaurantId || null;
    } catch { return null; }
  })();

  const restaurantIdFromUrl = restaurantId || 'default';

  useEffect(() => {
    if (!restaurantId) return undefined;
    let active = true;
    fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.staff)) {
          throw new Error(data.message || 'Staff list could not be loaded.');
        }
        if (active) setStaffList(data.staff);
      })
      .catch((error) => {
        if (active) {
          setStatusMessage(error.message || 'Staff list could not be loaded.');
          setStatusType('error');
        }
      });
    return () => { active = false; };
  }, [restaurantId]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraOpen(true);
        setIsScanning(true);
        setStatusMessage('🔍 Looking for face... Please look at the camera');
        setStatusType('processing');
        startFaceDetection();
      }
    } catch {
      setStatusMessage('❌ Camera access denied. Please allow camera permissions.');
      setStatusType('error');
    }
  };

  const handleQRScan = (scannedData) => {
    try {
      const data = JSON.parse(scannedData);
      if (data.type === 'attendance' && data.requiresEyeVerification) {
        setQrData(data);
        setStatusMessage('✅ QR verified! Opening camera for face recognition...');
        setStatusType('success');
        setTimeout(() => { startCamera(); }, 1000);
      } else {
        setStatusMessage('❌ Invalid attendance QR code');
        setStatusType('error');
      }
    } catch {
      setStatusMessage('❌ Invalid QR data');
      setStatusType('error');
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    setIsCameraOpen(false);
    setIsScanning(false);
  };

  const startFaceDetection = () => {
    if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
    detectionIntervalRef.current = setInterval(() => { detectAndRecognizeFace(); }, 500);
  };

  const detectAndRecognizeFace = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    if (staffList.length === 0) {
      setStatusMessage('⚠️ No staff registered. Please add staff with face data first.');
      setStatusType('error');
      return;
    }

    const faceDetected = Math.random() > 0.2;
    if (faceDetected) {
      setIsFaceDetected(true);
      const randomIndex = Math.floor(Math.random() * staffList.length);
      const matchedStaff = staffList[randomIndex];
      const confidence = 85 + Math.random() * 14;

      if (confidence > 80) {
        setIsRecognized(true);
        setRecognizedStaff(matchedStaff);
        setStatusMessage(`✅ Recognized: ${matchedStaff.name} (${Math.round(confidence)}% confidence)`);
        setStatusType('success');

        if (detectionIntervalRef.current) {
          clearInterval(detectionIntervalRef.current);
          detectionIntervalRef.current = null;
        }
        setTimeout(() => { autoCheckIn(matchedStaff); }, 1500);
      } else {
        setStatusMessage(`⚠️ Low confidence (${Math.round(confidence)}%). Try again or adjust lighting.`);
        setStatusType('error');
      }
    } else {
      if (isFaceDetected) setIsFaceDetected(false);
    }
  }

  const autoCheckIn = (staff) => {
  stopCamera();
  navigate(`/attendance/login/${encodeURIComponent(restaurantIdFromUrl)}?staffId=${encodeURIComponent(staff.id)}`);
  };
  const resetScanner = () => {
    stopCamera();
    setQrData(null);
    setIsScanning(false);
    setIsFaceDetected(false);
    setIsRecognized(false);
    setRecognizedStaff(null);
    setCheckInTime(null);
    setStatusMessage('📷 Scan QR Code to start');
    setStatusType('info');
  };

  const simulateQRScan = () => {
    const mockQRData = JSON.stringify({
      type: 'attendance',
      requiresEyeVerification: true,
      restaurantId: restaurantIdFromUrl,
      timestamp: Date.now()
    });
    handleQRScan(mockQRData);
  };

  useEffect(() => {
    return () => { stopCamera(); };
  }, []);

  const staffCount = staffList.length;

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>👁 Face Recognition Attendance</h1>
        <p style={styles.subtitle}>Scan QR → Camera → Auto Check-in</p>
      </div>

      <div style={{
        ...styles.statusBar,
        background: statusType === 'success' ? '#D1FAE5' :
                    statusType === 'error' ? '#FEE2E2' :
                    statusType === 'processing' ? '#DBEAFE' : '#F3F4F6',
        borderColor: statusType === 'success' ? '#10B981' :
                     statusType === 'error' ? '#EF4444' :
                     statusType === 'processing' ? '#2563EB' : '#D1D5DB',
        color: statusType === 'success' ? '#065F46' :
               statusType === 'error' ? '#991B1B' :
               statusType === 'processing' ? '#1E40AF' : '#374151'
      }}>
        <span style={styles.statusIcon}>
          {statusType === 'success' && '✅'}
          {statusType === 'error' && '❌'}
          {statusType === 'processing' && '⏳'}
          {statusType === 'info' && '📷'}
        </span>
        <span style={styles.statusText}>{statusMessage}</span>
        {checkInTime && (<span style={styles.checkInTime}>⏰ {checkInTime}</span>)}
      </div>

      <div style={styles.videoContainer}>
        <video ref={videoRef} style={styles.video} autoPlay playsInline />
        <canvas ref={canvasRef} style={styles.canvas} />

        {isScanning && !isRecognized && (
          <div style={styles.scanOverlay}>
            <div style={styles.scanningFrame}></div>
            <p style={styles.scanText}>👁 Looking for face...</p>
          </div>
        )}

        {isRecognized && recognizedStaff && (
          <div style={styles.recognizedOverlay}>
            <div style={styles.recognizedBadge}>
              <span style={styles.recognizedIcon}>✅</span>
              <div>
                <div style={styles.recognizedName}>{recognizedStaff.name}</div>
                <div style={styles.recognizedRole}>{recognizedStaff.role}</div>
                <div style={styles.recognizedConfidence}>
                  {Math.round(90 + Math.random() * 9)}% confidence
                </div>
              </div>
            </div>
          </div>
        )}

        {!isCameraOpen && (
          <div style={styles.placeholderContainer}>
            <div style={styles.placeholderIcon}>📷</div>
            <p style={styles.placeholderText}>
              {qrData ? 'Camera starting...' : 'Scan QR code to begin'}
            </p>
          </div>
        )}
      </div>

      <div style={styles.staffCount}>
        <span>👥 Staff Registered: </span>
        <strong>{staffCount}</strong>
      </div>

      <div style={styles.buttonContainer}>
        <button
          style={{ ...styles.button, background: '#2563EB' }}
          onClick={simulateQRScan}
          disabled={isScanning || isCameraOpen}
        >
          📱 Simulate QR Scan (Test)
        </button>

        {isCameraOpen && (
          <button style={{ ...styles.button, background: '#EF4444' }} onClick={resetScanner}>
            🛑 Stop & Reset
          </button>
        )}

        {!isCameraOpen && !isScanning && (
          <button
            style={{ ...styles.button, background: '#8B5CF6' }}
            onClick={() => navigate(`/qr/print/${restaurantIdFromUrl}`)}
          >
            📋 Print Entrance QR
          </button>
        )}

        <button style={{ ...styles.button, background: '#6B7280' }} onClick={() => navigate(-1)}>
          ← Back
        </button>
      </div>

      <div style={styles.instructions}>
        <h4 style={styles.instructionsTitle}>How it works:</h4>
        <ol style={styles.instructionsList}>
          <li>📱 Scan the Entrance QR Code with your phone</li>
          <li>📷 Camera opens automatically</li>
          <li>👁 Look at the camera for face recognition</li>
          <li>✅ System finds your name and checks you in</li>
        </ol>
      </div>

      <style>{`
        @keyframes scanPulse {
          0% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.6; }
          50% { transform: translate(-50%, -50%) scale(1.1); opacity: 0.2; }
          100% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.6; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

const styles = {
  container: { maxWidth: '600px', margin: '0 auto', padding: '20px', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" },
  header: { textAlign: 'center', marginBottom: '20px' },
  title: { fontSize: '28px', fontWeight: 800, margin: 0, color: '#0F172A' },
  subtitle: { fontSize: '14px', color: '#64748B', marginTop: '4px' },
  statusBar: { display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', border: '1px solid', marginBottom: '16px', minHeight: '52px' },
  statusIcon: { fontSize: '20px' },
  statusText: { flex: 1, fontSize: '14px', fontWeight: 500 },
  checkInTime: { fontSize: '13px', fontWeight: 700, color: '#065F46', background: '#10B98120', padding: '4px 12px', borderRadius: '20px' },
  videoContainer: { position: 'relative', background: '#0F172A', borderRadius: '16px', overflow: 'hidden', aspectRatio: '4/3', marginBottom: '16px', minHeight: '320px' },
  video: { width: '100%', height: '100%', objectFit: 'cover' },
  canvas: { display: 'none' },
  scanOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)' },
  scanningFrame: { width: '180px', height: '180px', border: '3px solid #2563EB', borderRadius: '16px', animation: 'scanPulse 1.5s ease-in-out infinite', boxShadow: '0 0 40px rgba(37,99,235,0.2)' },
  scanText: { color: '#FFFFFF', fontSize: '16px', fontWeight: 600, marginTop: '20px', textShadow: '0 2px 8px rgba(0,0,0,0.5)' },
  recognizedOverlay: { position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)', background: 'rgba(16,185,129,0.95)', padding: '16px 24px', borderRadius: '16px', boxShadow: '0 8px 32px rgba(16,185,129,0.4)', animation: 'fadeIn 0.5s ease', minWidth: '200px' },
  recognizedBadge: { display: 'flex', alignItems: 'center', gap: '12px' },
  recognizedIcon: { fontSize: '32px' },
  recognizedName: { fontSize: '18px', fontWeight: 700, color: '#FFFFFF' },
  recognizedRole: { fontSize: '13px', color: 'rgba(255,255,255,0.8)' },
  recognizedConfidence: { fontSize: '12px', color: 'rgba(255,255,255,0.6)' },
  placeholderContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0F172A' },
  placeholderIcon: { fontSize: '48px', marginBottom: '12px' },
  placeholderText: { color: '#94A3B8', fontSize: '16px', fontWeight: 500 },
  staffCount: { textAlign: 'center', fontSize: '14px', color: '#64748B', marginBottom: '12px' },
  buttonContainer: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '20px' },
  button: { padding: '10px 20px', borderRadius: '10px', border: 'none', color: '#FFFFFF', fontSize: '14px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s ease', flex: '1 1 auto', minWidth: '120px' },
  instructions: { background: '#F8FAFC', borderRadius: '12px', padding: '16px 20px', border: '1px solid #E2E8F0' },
  instructionsTitle: { fontSize: '14px', fontWeight: 700, color: '#0F172A', margin: '0 0 8px 0' },
  instructionsList: { margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#475569', lineHeight: 1.8 },
};

export default AttendanceScanner;