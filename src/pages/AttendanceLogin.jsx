import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { BACKEND, readApiJson } from '../lib/config';

const AttendanceLogin = () => {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qrStaffId = searchParams.get('staffId');
  
  console.log('🔍 AttendanceLogin loaded - restaurantId:', restaurantId);
  
  // ===== STATE =====
  const [staffList, setStaffList] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [staffPin, setStaffPin] = useState('');
  const [staffToken, setStaffToken] = useState('');
  const [authenticating, setAuthenticating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [step, setStep] = useState('select');
  const [verificationStatus, setVerificationStatus] = useState('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [attendanceMode, setAttendanceMode] = useState('check-in');
  const [restaurant, setRestaurant] = useState(null);
  const [attendance, setAttendance] = useState({});
  const [success, setSuccess] = useState(false);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  
  // ===== LOAD DATA =====
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const [restaurantResponse, staffResponse] = await Promise.all([
          fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`),
          fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`),
        ]);
        const [restaurantData, staffData] = await Promise.all([
          readApiJson(restaurantResponse),
          readApiJson(staffResponse),
        ]);
        if (!restaurantResponse.ok || !staffResponse.ok) {
          throw new Error(restaurantData.message || staffData.message || 'Attendance data could not be loaded.');
        }
        if (!active) return;
        setRestaurant(restaurantData);
        setStaffList(staffData.staff || []);
        if (!staffData.staff?.length) {
          setError('No staff members found. Please contact your manager.');
        } else if (qrStaffId) {
          const qrStaff = staffData.staff.find((staff) => String(staff.id) === String(qrStaffId));
          if (qrStaff) {
            setSelectedStaff(qrStaff);
            setStep('pin');
          } else {
            setError('This staff QR code is no longer valid. Select your account or contact your manager.');
          }
        }
      } catch (loadError) {
        if (!active) return;
        console.error('Attendance data load failed:', loadError);
        setError(loadError.message || 'Attendance data could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    console.log('📂 Loading data for restaurant:', restaurantId);
    loadData();
    return () => {
      active = false;
    };
  }, [restaurantId, qrStaffId]);
  
  // ===== SELECT STAFF =====
  const selectStaff = (staff) => {
    console.log('👤 Staff selected:', staff.name);
    setSelectedStaff(staff);
    setStaffPin('');
    setStaffToken('');
    setStep('pin');
    setVerificationStatus('');
  };

  const verifyStaffPin = async (event) => {
    event.preventDefault();
    if (!selectedStaff || !/^\d{4,12}$/.test(staffPin)) {
      setVerificationStatus('Enter your staff PIN.');
      return;
    }
    setAuthenticating(true);
    try {
      const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: selectedStaff.id, pin: staffPin }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Staff authentication failed.');
      }
      setStaffToken(data.token);
      setStaffPin('');
      const attendanceResponse = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}/today`, {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      const attendanceData = await readApiJson(attendanceResponse);
      if (!attendanceResponse.ok) throw new Error(attendanceData.message || 'Attendance status could not be loaded.');
      const todayAttendance = {};
      for (const record of attendanceData.records || []) {
        todayAttendance[record.staff_name || record.staffName] = {
          checkIn: record.check_in_at || record.timestamp,
          checkOut: record.check_out_at || null,
        };
      }
      setAttendance(todayAttendance);
      setStep('camera');
      setVerificationStatus(`📸 Please take a photo of ${selectedStaff.name}`);
      startCamera();
    } catch (loginError) {
      setVerificationStatus(loginError.message || 'Staff authentication failed.');
    } finally {
      setAuthenticating(false);
    }
  };
  
  // ===== CAMERA =====
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      });
      
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraOpen(true);
        setVerificationStatus('📸 Look at the camera and click "Capture Photo"');
      }
    } catch (err) {
      console.error('Camera error:', err);
      setVerificationStatus('❌ Camera access denied. Please allow camera permissions.');
    }
  };
  
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };
  
  // ===== CAPTURE PHOTO =====
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) {
      setVerificationStatus('❌ Camera not ready');
      return;
    }
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const photoData = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedPhoto(photoData);
    setStep('confirm');
    setVerificationStatus('✅ Photo captured! Click "Confirm" to complete check-in/out');
    
    // Stop camera
    stopCamera();
  };
  
  // ===== CONFIRM ATTENDANCE =====
  const confirmAttendance = async () => {
    if (!selectedStaff || !capturedPhoto) {
      alert('Please capture a photo first');
      return;
    }
    if (!staffToken) {
      setVerificationStatus('Staff authentication is required. Please start again.');
      return;
    }
    
    try {
      const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ action: attendanceMode, photo: capturedPhoto }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Attendance could not be recorded.');
      const record = data.record;
      setAttendance((current) => ({
        ...current,
        [selectedStaff.name]: {
          checkIn: record.check_in_at || record.timestamp,
          checkOut: record.check_out_at || null,
        },
      }));
      setSuccess(true);
      setVerificationStatus(`✅ ${selectedStaff.name} ${attendanceMode === 'check-in' ? 'checked in' : 'checked out'} successfully.`);
      setTimeout(() => navigate(`/owner/${restaurantId}`), 3000);
    } catch (attendanceError) {
      setVerificationStatus(`❌ ${attendanceError.message || 'Attendance could not be recorded.'}`);
    }
  };
  
  const goBack = () => {
    stopCamera();
    setStep('select');
    setSelectedStaff(null);
    setStaffPin('');
    setStaffToken('');
    setCapturedPhoto(null);
    setVerificationStatus('');
  };
  
  // ===== STYLES =====
  const styles = {
    container: {
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#F8FAFC',
      padding: '20px',
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    card: {
      background: '#FFFFFF',
      borderRadius: '20px',
      padding: '32px',
      maxWidth: '500px',
      width: '100%',
      boxShadow: '0 24px 80px rgba(0,0,0,0.08)',
      border: '1px solid #E2E8F0',
    },
    header: {
      textAlign: 'center',
      marginBottom: '24px',
    },
    title: {
      fontSize: '24px',
      fontWeight: 700,
      color: '#0F172A',
      margin: 0,
    },
    subtitle: {
      fontSize: '14px',
      color: '#64748B',
      margin: '4px 0 0',
    },
    restaurantName: {
      fontSize: '16px',
      fontWeight: 600,
      color: '#2563EB',
      marginTop: '4px',
    },
    error: {
      padding: '16px',
      background: '#FEF2F2',
      borderRadius: '12px',
      border: '1px solid #FECACA',
      color: '#DC2626',
      textAlign: 'center',
      marginBottom: '16px',
    },
    staffList: {
      maxHeight: '300px',
      overflowY: 'auto',
      border: '1px solid #E2E8F0',
      borderRadius: '12px',
    },
    staffItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '12px 16px',
      borderBottom: '1px solid #F1F5F9',
      cursor: 'pointer',
      transition: 'background 0.2s ease',
    },
    staffAvatar: {
      width: '40px',
      height: '40px',
      borderRadius: '50%',
      background: 'linear-gradient(135deg, #2563EB, #8B5CF6)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#FFFFFF',
      fontWeight: 700,
      fontSize: '16px',
      flexShrink: 0,
    },
    staffName: {
      fontWeight: 600,
      color: '#0F172A',
      fontSize: '14px',
    },
    staffRole: {
      fontSize: '12px',
      color: '#64748B',
    },
    staffStatus: {
      marginLeft: 'auto',
      fontSize: '11px',
      padding: '2px 10px',
      borderRadius: '12px',
    },
    statusPresent: {
      background: '#D1FAE5',
      color: '#10B981',
    },
    statusAbsent: {
      background: '#FEE2E2',
      color: '#EF4444',
    },
    videoContainer: {
      position: 'relative',
      width: '100%',
      borderRadius: '12px',
      overflow: 'hidden',
      background: '#0F172A',
      minHeight: '240px',
      marginBottom: '12px',
    },
    video: {
      width: '100%',
      height: 'auto',
      display: isCameraOpen ? 'block' : 'none',
      transform: 'scaleX(-1)',
    },
    canvas: {
      display: 'none',
    },
    cameraPlaceholder: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px',
      color: '#94A3B8',
    },
    capturedPhotoPreview: {
      width: '100%',
      maxHeight: '300px',
      objectFit: 'contain',
      borderRadius: '8px',
    },
    verificationStatus: {
      padding: '12px',
      borderRadius: '8px',
      background: '#F8FAFC',
      textAlign: 'center',
      fontSize: '13px',
      marginBottom: '12px',
      minHeight: '44px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusSuccess: {
      background: '#D1FAE5',
      color: '#10B981',
    },
    statusError: {
      background: '#FEF2F2',
      color: '#DC2626',
    },
    statusWarning: {
      background: '#FEF3C7',
      color: '#F59E0B',
    },
    buttonRow: {
      display: 'flex',
      gap: '8px',
      flexWrap: 'wrap',
    },
    btnPrimary: {
      flex: 1,
      padding: '10px 20px',
      borderRadius: '10px',
      border: 'none',
      background: 'linear-gradient(135deg, #2563EB, #8B5CF6)',
      color: '#FFFFFF',
      fontWeight: 600,
      cursor: 'pointer',
      fontSize: '14px',
      minWidth: '100px',
    },
    btnSecondary: {
      padding: '10px 20px',
      borderRadius: '10px',
      border: '1px solid #E2E8F0',
      background: 'transparent',
      color: '#64748B',
      fontWeight: 600,
      cursor: 'pointer',
      fontSize: '14px',
    },
    btnSuccess: {
      flex: 1,
      padding: '10px 20px',
      borderRadius: '10px',
      border: 'none',
      background: 'linear-gradient(135deg, #10B981, #059669)',
      color: '#FFFFFF',
      fontWeight: 600,
      cursor: 'pointer',
      fontSize: '14px',
    },
    btnDanger: {
      padding: '10px 20px',
      borderRadius: '10px',
      border: 'none',
      background: '#EF4444',
      color: '#FFFFFF',
      fontWeight: 600,
      cursor: 'pointer',
      fontSize: '14px',
    },
    modeToggle: {
      display: 'flex',
      gap: '8px',
      marginBottom: '16px',
    },
    modeBtn: {
      flex: 1,
      padding: '8px 16px',
      borderRadius: '8px',
      border: '2px solid #E2E8F0',
      background: 'transparent',
      fontWeight: 600,
      cursor: 'pointer',
      fontSize: '13px',
      color: '#64748B',
    },
    modeBtnActive: {
      borderColor: '#2563EB',
      background: '#EFF4FF',
      color: '#2563EB',
    },
    successIcon: {
      fontSize: '64px',
      textAlign: 'center',
      display: 'block',
      marginBottom: '16px',
    },
    successText: {
      textAlign: 'center',
      fontSize: '16px',
      fontWeight: 600,
      color: '#0F172A',
    },
    successSubtext: {
      textAlign: 'center',
      fontSize: '13px',
      color: '#64748B',
      marginTop: '4px',
    },
    spinner: {
      border: '4px solid #E2E8F0',
      borderTop: '4px solid #3B82F6',
      borderRadius: '50%',
      width: '40px',
      height: '40px',
      animation: 'spin 1s linear infinite',
      margin: '40px auto',
    },
  };
  
  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.spinner}></div>
          <p style={{ textAlign: 'center', color: '#64748B' }}>Loading...</p>
        </div>
      </div>
    );
  }
  
  // Success screen
  if (success) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <span style={styles.successIcon}>✅</span>
          <div style={styles.successText}>
            {selectedStaff?.name} {attendanceMode === 'check-in' ? 'Checked In' : 'Checked Out'}!
          </div>
          <div style={styles.successSubtext}>
            {attendanceMode === 'check-in' ? 'Welcome! Have a great day.' : 'Goodbye! See you tomorrow.'}
          </div>
          <div style={{ marginTop: '16px', textAlign: 'center' }}>
            <button style={styles.btnPrimary} onClick={() => navigate(`/owner/${restaurantId}`)}>
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div style={styles.container}>
      <div style={styles.card}>
        {/* Header */}
        <div style={styles.header}>
          <h1 style={styles.title}>📸 Attendance</h1>
          <p style={styles.subtitle}>Check in/out with photo verification</p>
          <div style={styles.restaurantName}>🏪 {restaurant?.name || 'Restaurant'}</div>
        </div>
        
        {/* Error */}
        {error && (
          <div style={styles.error}>
            ❌ {error}
            <br />
            <button 
              style={{ ...styles.btnPrimary, marginTop: '12px', padding: '6px 16px', fontSize: '12px' }}
              onClick={() => navigate(`/owner/${restaurantId}`)}
            >
              Go Back
            </button>
          </div>
        )}
        
        {/* STEP 1: Select Staff */}
        {step === 'select' && !error && (
          <>
            <div style={styles.modeToggle}>
              <button 
                style={{ ...styles.modeBtn, ...(attendanceMode === 'check-in' ? styles.modeBtnActive : {}) }}
                onClick={() => setAttendanceMode('check-in')}
              >
                ✅ Check In
              </button>
              <button 
                style={{ ...styles.modeBtn, ...(attendanceMode === 'check-out' ? styles.modeBtnActive : {}) }}
                onClick={() => setAttendanceMode('check-out')}
              >
                👋 Check Out
              </button>
            </div>
            
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '12px' }}>
              Select your name from the list below:
            </p>
            
            <div style={styles.staffList}>
              {staffList.map((staff) => {
                const isCheckedIn = attendance[staff.name]?.checkIn && !attendance[staff.name]?.checkOut;
                const isCheckedOut = attendance[staff.name]?.checkIn && attendance[staff.name]?.checkOut;
                
                let statusText = '';
                let statusStyle = {};
                
                if (attendanceMode === 'check-in' && isCheckedIn) {
                  statusText = '✅ Already checked in';
                  statusStyle = styles.statusPresent;
                } else if (attendanceMode === 'check-out' && !isCheckedIn) {
                  statusText = '❌ Not checked in';
                  statusStyle = styles.statusAbsent;
                } else if (attendanceMode === 'check-out' && isCheckedOut) {
                  statusText = '👋 Already checked out';
                  statusStyle = styles.statusAbsent;
                }
                
                return (
                  <div
                    key={staff.id}
                    style={styles.staffItem}
                    onClick={() => {
                      if (attendanceMode === 'check-in' && isCheckedIn) {
                        alert(`${staff.name} is already checked in today!`);
                        return;
                      }
                      if (attendanceMode === 'check-out' && !isCheckedIn) {
                        alert(`${staff.name} hasn't checked in today!`);
                        return;
                      }
                      if (attendanceMode === 'check-out' && isCheckedOut) {
                        alert(`${staff.name} already checked out!`);
                        return;
                      }
                      selectStaff(staff);
                    }}
                  >
                    <div style={styles.staffAvatar}>
                      {staff.name.charAt(0)}
                    </div>
                    <div>
                      <div style={styles.staffName}>{staff.name}</div>
                      <div style={styles.staffRole}>{staff.role}</div>
                    </div>
                    {statusText ? (
                      <span style={{ ...styles.staffStatus, ...statusStyle }}>
                        {statusText}
                      </span>
                    ) : (
                      <span style={{ ...styles.staffStatus, background: '#EFF4FF', color: '#2563EB' }}>
                        Select →
                      </span>
                    )}

                    {step === 'pin' && selectedStaff && (
                      <form onSubmit={verifyStaffPin}>
                        <p style={{ fontSize: '14px', color: '#334155', marginBottom: '12px' }}>
                          Enter the PIN for {selectedStaff.name} to continue.
                        </p>
                        <input
                          type="password"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={12}
                          pattern="[0-9]{4,12}"
                          value={staffPin}
                          onChange={(event) => setStaffPin(event.target.value.replace(/\D/g, '').slice(0, 12))}
                          aria-label="Staff PIN"
                          style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '20px', letterSpacing: '8px', textAlign: 'center', marginBottom: '12px' }}
                        />
                        {verificationStatus && <div style={styles.error}>{verificationStatus}</div>}
                        <div style={styles.buttonRow}>
                          <button type="submit" style={styles.btnPrimary} disabled={authenticating || !/^\d{4,12}$/.test(staffPin)}>
                            {authenticating ? 'Verifying…' : 'Continue'}
                          </button>
                          <button type="button" style={styles.btnSecondary} onClick={goBack}>Back</button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
            
            {staffList.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: '#94A3B8' }}>
                No staff members found. Please contact your manager.
              </div>
            )}
          </>
        )}
        
        {/* STEP 2: Camera */}
        {step === 'camera' && selectedStaff && (
          <>
            <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={styles.staffAvatar}>{selectedStaff.name.charAt(0)}</div>
              <div>
                <div style={{ fontWeight: 600, color: '#0F172A' }}>{selectedStaff.name}</div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>{selectedStaff.role}</div>
              </div>
              <button style={{ ...styles.btnSecondary, marginLeft: 'auto', padding: '4px 12px', fontSize: '12px' }} onClick={goBack}>
                Change
              </button>
            </div>
            
            <div style={styles.videoContainer}>
              <video
                ref={videoRef}
                style={styles.video}
                autoPlay
                playsInline
              />
              <canvas ref={canvasRef} style={styles.canvas} />
              
              {!isCameraOpen && (
                <div style={styles.cameraPlaceholder}>
                  <span style={{ fontSize: '48px', opacity: 0.3 }}>📷</span>
                  <p>Starting camera...</p>
                </div>
              )}
            </div>
            
            <div style={{ 
              ...styles.verificationStatus,
              ...(verificationStatus.includes('✅') ? styles.statusSuccess : {}),
              ...(verificationStatus.includes('❌') ? styles.statusError : {}),
              ...(verificationStatus.includes('⚠️') ? styles.statusWarning : {}),
            }}>
              {verificationStatus}
            </div>
            
            <div style={styles.buttonRow}>
              <button 
                style={styles.btnSuccess}
                onClick={capturePhoto}
                disabled={!isCameraOpen}
              >
                <i className="bi-camera"></i> Capture Photo
              </button>
              <button style={styles.btnDanger} onClick={stopCamera}>
                <i className="bi-x"></i> Stop
              </button>
            </div>
          </>
        )}
        
        {/* STEP 3: Confirm */}
        {step === 'confirm' && selectedStaff && capturedPhoto && (
          <>
            <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={styles.staffAvatar}>{selectedStaff.name.charAt(0)}</div>
              <div>
                <div style={{ fontWeight: 600, color: '#0F172A' }}>{selectedStaff.name}</div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>{selectedStaff.role}</div>
              </div>
              <button style={{ ...styles.btnSecondary, marginLeft: 'auto', padding: '4px 12px', fontSize: '12px' }} onClick={goBack}>
                Change
              </button>
            </div>
            
            <img 
              src={capturedPhoto} 
              alt="Staff photo" 
              style={styles.capturedPhotoPreview}
            />
            
            <div style={{ 
              ...styles.verificationStatus,
              background: '#D1FAE5',
              color: '#10B981',
            }}>
              ✅ Photo captured! Ready to {attendanceMode === 'check-in' ? 'check in' : 'check out'}.
            </div>
            
            <div style={styles.buttonRow}>
              <button 
                style={styles.btnSuccess}
                onClick={confirmAttendance}
              >
                ✅ Confirm {attendanceMode === 'check-in' ? 'Check In' : 'Check Out'}
              </button>
              <button 
                style={styles.btnSecondary}
                onClick={() => {
                  setStep('camera');
                  setCapturedPhoto(null);
                  startCamera();
                }}
              >
                Retake Photo
              </button>
            </div>
          </>
        )}
        
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
};

export default AttendanceLogin;