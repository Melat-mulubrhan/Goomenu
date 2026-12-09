 import { useState, useEffect, useRef, useCallback } from 'react';
 import { useParams } from 'react-router-dom';
import { BACKEND, readApiJson } from '../lib/config';

export default function AttendanceCheckin() {
  const { restaurantId } = useParams();
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(null);
  const [staffPin, setStaffPin] = useState('');
  const [staffToken, setStaffToken] = useState('');
  const [photo, setPhoto] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [countdown, setCountdown] = useState(3);
  const [cameraReady, setCameraReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [alreadyCheckedIn, setAlreadyCheckedIn] = useState(false);
  const [checkedInToday, setCheckedInToday] = useState([]);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // Load staff and check today's attendance
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${BACKEND}/api/staff/${restaurantId}/public`);
        const data = await res.json();
        const staffList = Array.isArray(data) ? data : data?.staff;
        if (!cancelled && res.ok && Array.isArray(staffList)) {
          setStaff(staffList);
        } else if (!cancelled) {
          if (data?.message) setMsg(data.message);
          else setMsg('Could not load staff list.');
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setMsg('Could not load staff list. Check your connection and try again.');
      }

      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [restaurantId]);

  // Start camera
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setCameraReady(true);
          setMsg('◆ Look at the camera');
          setCountdown(3);
        };
      }
    } catch (err) {
      console.error('Camera error:', err);
      setMsg('✕ Camera access denied. Please allow camera permissions.');
      setTimeout(() => setStep(1), 2000);
    }
  }, []);

  const verifyPin = async (event) => {
    event.preventDefault();
    if (!selected || !/^\d{4,12}$/.test(staffPin)) return;
    setIsProcessing(true);
    try {
      const loginResponse = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: selected.id, pin: staffPin }),
      });
      const loginData = await readApiJson(loginResponse);
      if (!loginResponse.ok || !loginData.success) throw new Error(loginData.message || 'Staff authentication failed.');
      const todayResponse = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}/today`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      const todayData = await readApiJson(todayResponse);
      if (!todayResponse.ok) throw new Error(todayData.message || 'Attendance status could not be loaded.');
      const attended = (todayData.records || []).some((record) => String(record.staff_id || record.staffId) === String(selected.id));
      setStaffToken(loginData.token);
      setStaffPin('');
      setCheckedInToday(attended ? [selected.id] : []);
      if (attended) {
        setAlreadyCheckedIn(true);
        setMsg(`⛔ ${selected.name} already has an attendance record today.`);
        setStep(1);
        setSelected(null);
        return;
      }
      setStep(2);
      setMsg('◆ Opening camera...');
      setCountdown(3);
    } catch (error) {
      setMsg(`✕ ${error.message || 'Staff authentication failed.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const saveAttendance = useCallback(async (photoData) => {
    if (!selected || !staffToken || !photoData) {
      setMsg('✕ Staff authentication and a captured photo are required.');
      setIsProcessing(false);
      return;
    }
    setIsProcessing(true);
    setMsg('📤 Saving attendance...');
    try {
      const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ action: 'check-in', photo: photoData }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Attendance could not be recorded.');
      setStep(4);
      setMsg('✅ Check-in complete!');
      setCheckedInToday((current) => [...new Set([...current, selected.id])]);
    } catch (error) {
      setMsg(`✕ ${error.message || 'Attendance could not be recorded.'}`);
      setStep(3);
    } finally {
      setIsProcessing(false);
    }
  }, [restaurantId, selected, staffToken]);

  const takePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) {
      setMsg('✕ Camera not ready');
      return;
    }

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      canvas.width = 320;
      canvas.height = 240;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.4);
      setPhoto(dataUrl);
      if (videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
      setCameraReady(false);
      setStep(3);
      setMsg('◆ Photo captured! Sending attendance...');
      saveAttendance(dataUrl);
    } catch (error) {
      console.error('Error taking attendance photo:', error);
      setMsg('✕ Error capturing photo. Please try again.');
      setTimeout(() => setStep(1), 2000);
    }
  }, [saveAttendance]);

  useEffect(() => {
    if (step !== 2 || !selected) return undefined;
    const timer = setTimeout(() => startCamera(), 0);
    return () => clearTimeout(timer);
  }, [step, selected, startCamera]);

  useEffect(() => {
    if (step === 2 && countdown > 0 && cameraReady) {
      const timer = setTimeout(() => setCountdown((current) => current - 1), 1000);
      return () => clearTimeout(timer);
    }
    if (step === 2 && countdown === 0 && cameraReady) takePhoto();
  }, [step, countdown, cameraReady, takePhoto]);

  const goBack = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
    setStep(1);
    setMsg('');
    setPhoto(null);
    setSelected(null);
    setStaffPin('');
    setStaffToken('');
    setCountdown(3);
    setIsProcessing(false);
  };

  const startOver = () => {
    setStep(1);
    setMsg('');
    setPhoto(null);
    setSelected(null);
    setStaffPin('');
    setStaffToken('');
    setCountdown(3);
    setCameraReady(false);
    setIsProcessing(false);
    setAlreadyCheckedIn(false);
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner}></div>
        <p style={styles.loadingText}>Loading...</p>
      </div>
    );
  }

  return (
    <div className="attendance-page" style={styles.container}>
      <div style={styles.bgImage}></div>
      <div style={styles.bgOverlay}></div>
      <div style={styles.bgBlur}></div>
      <div style={styles.bgGlow}></div>
      
      <div style={styles.welcomeOverlay}>
        <div style={styles.welcomeContent}>
          <p style={styles.welcomeLabel}>WELCOME TO</p>
          <h1 style={styles.welcomeTitle}>Menu Nova</h1>
          <p style={styles.welcomeText}>Your presence is valued.<br />Begin your shift with excellence.</p>
          <div style={styles.welcomeLine}></div>
        </div>
      </div>
      
      <div className="attendance-card" style={styles.card}>
        <div style={styles.badge}>
          <span style={styles.badgeIcon}>◆</span>
          STAFF ATTENDANCE
        </div>
        
        <div style={styles.header}>
          <div style={styles.logo}>
            <span style={styles.logoIcon}>N</span>
          </div>
          <div>
            <h1 style={styles.title}>Menu Nova</h1>
            <p style={styles.subtitle}>Premium Staff Attendance</p>
          </div>
        </div>

        <div style={styles.divider}></div>

        {/* ===== STRICT RULE WARNING ===== */}
        <div style={{ 
          padding: "8px 12px", 
          borderRadius: "2px", 
          marginBottom: "16px",
          background: '#fbf7f0',
          border: '1px solid #eee2cf',
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}>
          <span style={{ fontSize: "16px" }}>⛔</span>
          <span style={{ fontSize: "12px", color: "#725b43" }}>
            <strong style={{ color: "#6b4828" }}>Strict Rule:</strong> One check-in per day only!
          </span>
        </div>

        {msg && (
          <div style={{
            ...styles.msgBox,
            background: msg.includes('✕') ? '#fff1ef' : 
                       msg.includes('✅') ? '#edf7ef' : 
                       msg.includes('⛔') ? '#fff1ef' :
                       msg.includes('📤') ? '#fbf6eb' :
                       '#fbf6eb',
            borderColor: msg.includes('✕') ? '#f0cbc6' : 
                        msg.includes('✅') ? '#cfe5d2' : 
                        msg.includes('⛔') ? '#f0cbc6' :
                        msg.includes('📤') ? '#ead9b8' :
                        '#ead9b8',
            color: msg.includes('✕') ? '#8e332b' : 
                   msg.includes('✅') ? '#356342' : 
                   msg.includes('⛔') ? '#8e332b' :
                   msg.includes('📤') ? '#735623' :
                   '#735623'
          }}>
            <span style={styles.msgIcon}>
              {msg.includes('✕') ? '✕' : 
               msg.includes('✅') ? '✓' : 
               msg.includes('⛔') ? '⛔' :
               msg.includes('📤') ? '📤' : '◆'}
            </span>
            <span>{msg}</span>
          </div>
        )}

        {step === 1 && (
          <div style={styles.selectSection}>
            <label style={styles.label}>SELECT YOUR NAME</label>
            <div style={styles.selectWrapper}>
              <select
                className="attendance-select"
                style={{
                  ...styles.select,
                  border: alreadyCheckedIn ? '2px solid #b94a40' : '1px solid #d9cbbb'
                }}
                value={selected?.id || ''}
                onChange={(e) => {
                  const s = staff.find(m => m.id === e.target.value);
                  setSelected(s);
                  if (s) {
                    setStaffPin('');
                    setStep(5);
                    setMsg('◆ Enter your staff PIN to continue.');
                  }
                }}
                disabled={isProcessing}
              >
                <option value="">Choose your name...</option>
                {staff.map(m => {
                  const checkedIn = checkedInToday.includes(m.id);
                  return (
                    <option key={m.id} value={m.id} disabled={checkedIn}>
                      {m.name} — {m.role} {checkedIn ? '⛔ (Already checked in)' : ''}
                    </option>
                  );
                })}
              </select>
              <div style={styles.selectArrow}>▾</div>
            </div>
            {staff.length === 0 && (
              <p style={styles.errorText}>
                ✕ No staff members found. Contact manager.
              </p>
            )}
            {alreadyCheckedIn && (
              <p style={{ 
                fontSize: 12, 
                color: '#8e332b', 
                marginTop: 6,
                padding: '8px 12px',
                border: '1px solid #f0cbc6',
                borderRadius: '8px',
                background: '#fff1ef'
              }}>
                ⛔ You already checked in today! Only ONE check-in per day is allowed.
              </p>
            )}
            {/* Show staff who already checked in */}
            {checkedInToday.length > 0 && (
              <div style={{
                marginTop: 12,
                padding: '8px 12px',
                border: '1px solid #eee7df',
                borderRadius: '8px'
              }}>
                <p style={{ fontSize: 10, color: '#75685c', margin: 0 }}>
                  ✅ Already checked in today ({checkedInToday.length}):
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: 4 }}>
                  {staff.filter(m => checkedInToday.includes(m.id)).map(m => (
                    <span key={m.id} style={{
                      fontSize: 10,
                      color: '#735623',
                      padding: '2px 8px',
                      border: '1px solid #ead9b8',
                      borderRadius: '6px'
                    }}>
                      ✅ {m.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 5 && selected && (
          <form onSubmit={verifyPin} style={{ marginTop: '20px' }}>
            <label style={styles.label} htmlFor="staff-attendance-pin">ENTER YOUR STAFF PIN</label>
            <input
              id="staff-attendance-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              pattern="[0-9]{4,12}"
              value={staffPin}
              onChange={(event) => setStaffPin(event.target.value.replace(/\D/g, '').slice(0, 12))}
              style={{ ...styles.select, width: '100%', letterSpacing: '8px', textAlign: 'center' }}
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              <button type="submit" style={styles.stayBtn} disabled={isProcessing || !/^\d{4,12}$/.test(staffPin)}>
                {isProcessing ? 'Verifying...' : 'Continue'}
              </button>
              <button type="button" style={styles.cancelBtn} onClick={goBack}>Back</button>
            </div>
          </form>
        )}

        {step === 2 && selected && (
          <div style={styles.cameraSection}>
            <div style={styles.cameraWrapper}>
              <video 
                ref={videoRef} 
                style={styles.video} 
                autoPlay 
                playsInline 
                muted 
              />
              <canvas ref={canvasRef} style={styles.hidden} />
              
              {countdown > 0 && (
                <div style={styles.countdownOverlay}>
                  <div style={styles.countdownCircle}>
                    <span style={styles.countdownNumber}>{countdown}</span>
                  </div>
                </div>
              )}
              
              <div style={styles.faceGuide}>
                <div style={styles.guideRing}></div>
              </div>
              
              <div style={styles.cameraInfo}>
                <span style={styles.cameraName}>
                  <span style={styles.cameraDot}></span>
                  {selected?.name}
                </span>
                <span style={styles.cameraStatus}>
                  {countdown > 0 ? `◆ ${countdown}s` : '◆ Capturing...'}
                </span>
              </div>
            </div>
            
            <button style={styles.cancelBtn} onClick={goBack} disabled={isProcessing}>
              ✕ Cancel
            </button>
          </div>
        )}

        {step === 3 && photo && (
          <div style={styles.sendingSection}>
            <div style={styles.sendingAnimation}>
              <div style={styles.sendingSpinner}></div>
            </div>
            <p style={styles.sendingText}>
              {isProcessing ? '📤 Sending to OwnerDashboard...' : '◆ Processing...'}
            </p>
            <div style={styles.photoPreview}>
              <img src={photo} alt="Your photo" style={styles.previewImage} />
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={styles.doneSection}>
            <div style={styles.successAnimation}>
              <div style={styles.successCircle}>
                <span style={styles.successCheck}>✓</span>
              </div>
            </div>
            <h2 style={styles.successTitle}>Check-in Complete</h2>
            <p style={styles.successText}>{selected?.name} • {selected?.role}</p>
            <p style={styles.successTime}>
              ◆ {new Date().toLocaleString()}
            </p>
            <div style={styles.donePhoto}>
              <img src={photo} alt="Your photo" style={styles.doneImage} />
            </div>
            <div style={styles.doneBadge}>✓ Sent to OwnerDashboard</div>
            <div style={{
              marginTop: 8,
              padding: '4px 12px',
              background: '#fbf6eb',
              borderRadius: '6px',
              fontSize: 10,
              color: '#735623'
            }}>
              ⛔ You cannot check in again today
            </div>
            
            <button style={styles.stayBtn} onClick={startOver}>
              ◆ Check-in Another Person
            </button>
          </div>
        )}

        <div style={styles.footer}>
          <span style={styles.footerText}>Menu Nova ◆ Premium Staff Attendance</span>
        </div>
      </div>

      <style>{`
        .attendance-select:focus-visible {
          border-color: #8a5a32 !important;
          box-shadow: 0 0 0 3px rgba(138, 90, 50, 0.14);
        }
        .attendance-select option {
          background: #fff;
          color: #35271d;
        }
        .attendance-page button:hover:not(:disabled) {
          filter: brightness(0.96);
        }
        .attendance-page button:focus-visible {
          outline: 3px solid rgba(138, 90, 50, 0.3);
          outline-offset: 2px;
        }
        .attendance-page button:disabled {
          cursor: not-allowed;
          opacity: 0.65;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes countdownPulse {
          0% { transform: scale(1.5); opacity: 1; }
          100% { transform: scale(0.8); opacity: 0; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.8; }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

const styles = {
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f6f3ee',
    color: '#35271d',
    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif"
  },
  loadingSpinner: {
    width: 48,
    height: 48,
    border: '3px solid #e8dfd4',
    borderTopColor: '#80512f',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite'
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#75685c'
  },
  container: {
    minHeight: '100vh',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'clamp(24px, 5vh, 52px) 16px',
    position: 'relative',
    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
    overflowX: 'hidden',
    overflowY: 'auto',
    background: '#f6f3ee'
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundImage: 'radial-gradient(ellipse at 50% 0%, rgba(216, 193, 159, 0.3), transparent 58%)',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    zIndex: 0,
    filter: 'none'
  },
  bgOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'linear-gradient(180deg, rgba(246, 243, 238, 0.25), rgba(246, 243, 238, 0.9))',
    zIndex: 1
  },
  bgBlur: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backdropFilter: 'none',
    WebkitBackdropFilter: 'none',
    zIndex: 1,
    pointerEvents: 'none'
  },
  bgGlow: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '520px',
    height: '520px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(183, 122, 75, 0.08) 0%, transparent 70%)',
    zIndex: 1,
    pointerEvents: 'none'
  },
  welcomeOverlay: {
    position: 'relative',
    width: '100%',
    textAlign: 'center',
    zIndex: 2,
    padding: '0 16px',
    marginBottom: 24
  },
  welcomeContent: {
    display: 'inline-block',
    background: 'rgba(255, 255, 255, 0.74)',
    padding: '16px 28px',
    borderRadius: '14px',
    border: '1px solid #e9dfd2',
    boxShadow: '0 8px 24px rgba(56, 38, 22, 0.05)'
  },
  welcomeLabel: {
    fontSize: '10px',
    letterSpacing: '4px',
    color: '#8a5a32',
    textTransform: 'uppercase',
    margin: 0,
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  welcomeTitle: {
    fontSize: 'clamp(26px, 6vw, 32px)',
    fontWeight: 700,
    color: '#35271d',
    margin: '4px 0',
    letterSpacing: '1px',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  welcomeText: {
    fontSize: '13px',
    color: '#75685c',
    margin: '6px 0 0 0',
    lineHeight: 1.6,
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  welcomeLine: {
    width: '40px',
    height: '1px',
    background: 'linear-gradient(90deg, transparent, #b77a4b, transparent)',
    margin: '10px auto 0 auto'
  },
  card: {
    background: '#fff',
    boxSizing: 'border-box',
    borderRadius: '18px',
    padding: 'clamp(24px, 5vw, 34px)',
    maxWidth: 480,
    width: '100%',
    boxShadow: '0 18px 48px rgba(53, 39, 29, 0.12)',
    position: 'relative',
    zIndex: 2,
    border: '1px solid #e9dfd2'
  },
  badge: {
    position: 'absolute',
    top: -12,
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#8a5a32',
    color: '#fff',
    fontSize: '9px',
    fontWeight: 400,
    padding: '6px 18px',
    borderRadius: '20px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    border: '1px solid rgba(255,255,255,0.55)',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  badgeIcon: {
    fontSize: '8px',
    color: '#fff'
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    marginBottom: 22
  },
  logo: {
    width: 46,
    height: 46,
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #a56d3e, #704322)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 5px 14px rgba(112, 67, 34, 0.17)'
  },
  logoIcon: {
    fontSize: '21px',
    fontWeight: 700,
    color: '#fff',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  title: {
    fontSize: '21px',
    fontWeight: 700,
    color: '#35271d',
    margin: 0,
    letterSpacing: '0.5px',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  subtitle: {
    fontSize: '10px',
    color: '#77685b',
    margin: 0,
    fontWeight: 400,
    letterSpacing: '1px',
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    textTransform: 'uppercase'
  },
  divider: {
    height: 1,
    background: 'linear-gradient(90deg, transparent, #e8d9c8, transparent)',
    marginBottom: 22
  },
  msgBox: {
    padding: '10px 14px',
    borderRadius: '10px',
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    border: '1px solid transparent',
    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
    whiteSpace: 'pre-line'
  },
  msgIcon: {
    fontSize: '14px'
  },
  selectSection: {
    marginBottom: 8
  },
  label: {
    fontSize: '9px',
    fontWeight: 600,
    color: '#514337',
    display: 'block',
    marginBottom: 9,
    letterSpacing: '1.2px',
    textTransform: 'uppercase',
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  selectWrapper: {
    position: 'relative'
  },
  select: {
    width: '100%',
    padding: '15px 44px 15px 16px',
    borderRadius: '10px',
    border: '1px solid #d9cbbb',
    fontSize: '14px',
    background: '#fff',
    color: '#35271d',
    outline: 'none',
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
    appearance: 'none',
    cursor: 'pointer',
    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif"
  },
  selectArrow: {
    position: 'absolute',
    right: 14,
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    color: '#8a5a32',
    fontSize: '12px'
  },
  errorText: {
    fontSize: 12,
    color: '#963c33',
    marginTop: 6,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  cameraSection: {
    marginTop: 4
  },
  cameraWrapper: {
    position: 'relative',
    width: '100%',
    paddingTop: '75%',
    background: '#000',
    borderRadius: '14px',
    overflow: 'hidden',
    boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  hidden: {
    display: 'none'
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10
  },
  countdownCircle: {
    width: 80,
    height: 80,
    borderRadius: '50%',
    background: 'rgba(0,0,0,0.6)',
    backdropFilter: 'blur(12px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid rgba(183, 122, 75, 0.35)'
  },
  countdownNumber: {
    fontSize: 48,
    fontWeight: 700,
    color: '#E6B98E',
    textShadow: '0 4px 16px rgba(0,0,0,0.5)',
    animation: 'countdownPulse 1s ease-out',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  faceGuide: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none'
  },
  guideRing: {
    width: '50%',
    height: '65%',
    borderRadius: '50%',
    border: '1px solid rgba(200, 180, 130, 0.06)',
    boxShadow: '0 0 0 9999px rgba(0,0,0,0.15)'
  },
  cameraInfo: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    display: 'flex',
    justifyContent: 'space-between',
    padding: '0 16px',
    zIndex: 5
  },
  cameraName: {
    color: '#C8B482',
    fontSize: 12,
    fontWeight: 600,
    textShadow: '0 2px 8px rgba(0,0,0,0.8)',
    padding: '4px 12px',
    background: 'rgba(0,0,0,0.5)',
    borderRadius: '11px',
    backdropFilter: 'blur(12px)',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  cameraDot: {
    width: 5,
    height: 5,
    borderRadius: '50%',
    background: '#C8B482',
    display: 'inline-block',
    animation: 'pulse 1.5s infinite'
  },
  cameraStatus: {
    color: '#C8B8A8',
    fontSize: 11,
    textShadow: '0 2px 8px rgba(0,0,0,0.8)',
    padding: '4px 12px',
    background: 'rgba(0,0,0,0.5)',
    borderRadius: '11px',
    backdropFilter: 'blur(12px)',
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  cancelBtn: {
    width: '100%',
    padding: 12,
    borderRadius: '9px',
    border: '1px solid #e3d8cb',
    background: '#fff',
    color: '#574638',
    fontSize: 13,
    fontWeight: 400,
    cursor: 'pointer',
    marginTop: 12,
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  sendingSection: {
    textAlign: 'center',
    padding: '12px 0'
  },
  sendingAnimation: {
    width: 48,
    height: 48,
    margin: '0 auto 16px'
  },
  sendingSpinner: {
    width: 48,
    height: 48,
    border: '2px solid #eee6dc',
    borderTopColor: '#8a5a32',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    margin: '0 auto'
  },
  sendingText: {
    fontSize: 14,
    color: '#574638',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  photoPreview: {
    marginTop: 12,
    borderRadius: '10px',
    overflow: 'hidden'
  },
  previewImage: {
    width: '100%',
    maxHeight: 180,
    objectFit: 'contain',
    borderRadius: '10px',
    background: 'rgba(255,255,255,0.02)'
  },
  doneSection: {
    textAlign: 'center',
    padding: '8px 0'
  },
  successAnimation: {
    marginBottom: 12
  },
  successCircle: {
    width: 64,
    height: 64,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #aa7a4c, #80512f)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto',
    boxShadow: '0 8px 24px rgba(128, 81, 47, 0.2)',
    animation: 'float 3s ease-in-out infinite'
  },
  successCheck: {
    fontSize: '28px',
    color: '#fff',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  successTitle: {
    fontSize: '20px',
    fontWeight: 700,
    color: '#35271d',
    margin: '0 0 4px 0',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  successText: {
    fontSize: 14,
    color: '#625346',
    margin: '0 0 2px 0',
    fontFamily: "'Georgia', 'Times New Roman', serif"
  },
  successTime: {
    fontSize: 12,
    color: '#817366',
    margin: '0 0 12px 0',
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  donePhoto: {
    borderRadius: '10px',
    overflow: 'hidden',
    maxWidth: 160,
    margin: '0 auto'
  },
  doneImage: {
    width: '100%',
    height: 'auto',
    borderRadius: '10px',
    border: '1px solid #e9dfd2'
  },
  doneBadge: {
    display: 'inline-block',
    marginTop: 12,
    padding: '4px 16px',
    background: '#fbf6eb',
    borderRadius: '7px',
    color: '#735623',
    fontSize: 11,
    fontWeight: 400,
    border: '1px solid #ead9b8',
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    letterSpacing: '1px'
  },
  stayBtn: {
    width: '100%',
    marginTop: 18,
    padding: '12px',
    borderRadius: '9px',
    border: '1px solid #80512f',
    background: '#80512f',
    color: '#fff',
    fontSize: 13,
    fontWeight: 400,
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  },
  footer: {
    marginTop: 24,
    paddingTop: 16,
    borderTop: '1px solid #eee7df',
    textAlign: 'center'
  },
  footerText: {
    fontSize: 10,
    color: '#817366',
    letterSpacing: '1px',
    fontFamily: "'Helvetica Neue', Arial, sans-serif"
  }
};