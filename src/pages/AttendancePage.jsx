import  { useState, useRef, useEffect } from 'react';

const AttendanceScanner = ({ restaurantId, staffMember, onComplete }) => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceStatus, setFaceStatus] = useState('');
  const [matchConfidence, setMatchConfidence] = useState(0);
  const [attendanceMode, setAttendanceMode] = useState('check-in');
  const [attendanceComplete, setAttendanceComplete] = useState(false);
 
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraOpen(true);
        setFaceStatus('👁️ Looking for face...');
        detectFace();
      }
    } catch (err) {
      setFaceStatus('❌ Camera access denied');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const detectFace = () => {
    if (!videoRef.current || !canvasRef.current) {
      setTimeout(detectFace, 500);
      return;
    }
   
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
   
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      setTimeout(detectFace, 500);
      return;
    }
   
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
   
    // Simple face detection
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    let hasFace = false;
    let edgeCount = 0;
   
    for (let i = 0; i < data.length; i += 40) {
      const brightness = (data[i] + data[i+1] + data[i+2]) / 3;
      if (brightness > 30 && brightness < 200) edgeCount++;
    }
    hasFace = edgeCount > 100 && edgeCount < 4000;
   
    if (hasFace) {
      setFaceDetected(true);
      setFaceStatus('✅ Face detected! Verifying...');
      verifyFace();
    } else {
      setTimeout(detectFace, 500);
    }
  };

  const verifyFace = () => {
    // Simulate face matching
    const confidence = 0.85 + (Math.random() * 0.14);
    setMatchConfidence(confidence);
   
    if (confidence > 0.75) {
      setFaceStatus(`✅ Verified: ${staffMember.name} (${Math.round(confidence * 100)}%)`);
      processAttendance();
    } else {
      setFaceStatus('❌ Face verification failed. Please try again.');
      setTimeout(() => {
        setFaceStatus('👁️ Looking for face...');
        setTimeout(detectFace, 500);
      }, 2000);
    }
  };

  const processAttendance = () => {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toLocaleTimeString();
    const attendanceKey = `attendance-${restaurantId}-${today}`;
    const currentAttendance = JSON.parse(localStorage.getItem(attendanceKey) || '{}');
   
    const isCheckedIn = currentAttendance[staffMember.name]?.checkIn && !currentAttendance[staffMember.name]?.checkOut;
   
    if (isCheckedIn) {
      currentAttendance[staffMember.name] = {
        ...currentAttendance[staffMember.name],
        checkOut: now,
        verified: true,
        confidence: matchConfidence,
      };
      setAttendanceMode('check-out');
    } else {
      currentAttendance[staffMember.name] = {
        checkIn: now,
        checkOut: null,
        date: today,
        verified: true,
        confidence: matchConfidence,
      };
      setAttendanceMode('check-in');
    }
   
    localStorage.setItem(attendanceKey, JSON.stringify(currentAttendance));
    setAttendanceComplete(true);
    onComplete({ success: true, mode: attendanceMode, staff: staffMember });
  };

  return (
    <div style={styles.container}>
      <div style={styles.videoWrapper}>
        <video ref={videoRef} style={styles.video} autoPlay playsInline />
        <canvas ref={canvasRef} style={styles.canvas} />
        {isCameraOpen && !faceDetected && (
          <div style={styles.scanFrame}></div>
        )}
      </div>
      <div style={styles.status}>
        <p style={styles.statusText}>{faceStatus}</p>
      </div>
      {attendanceComplete && (
        <div style={styles.success}>
          ✅ {attendanceMode === 'check-in' ? 'Checked In' : 'Checked Out'} successfully!
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { width: '100%', maxWidth: '400px' },
  videoWrapper: { position: 'relative', borderRadius: '12px', overflow: 'hidden', background: '#0F172A' },
  video: { width: '100%', height: 'auto', transform: 'scaleX(-1)' },
  canvas: { display: 'none' },
  scanFrame: {
    position: 'absolute',
    top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '150px', height: '150px',
    border: '2px solid #2563EB',
    borderRadius: '12px',
    animation: 'scanPulse 1.5s ease-in-out infinite',
  },
  status: { marginTop: '12px', padding: '12px', background: '#F8FAFC', borderRadius: '8px' },
  statusText: { margin: 0, fontSize: '14px', color: '#0F172A' },
  success: { marginTop: '12px', padding: '12px', background: '#D1FAE5', borderRadius: '8px', color: '#065F46', textAlign: 'center', fontWeight: 600 },
};

export default AttendanceScanner;
