import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BACKEND, authHeaders, readApiJson } from '../lib/config';

const StaffManagement = () => {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [staff, setStaff] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    name: '',
    role: '',
    phone: '',
    pin: '',
    shift: 'Morning',
    faceData: null,
    eyeColor: 'Brown',
    hasLenses: false
  });
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [scanStage, setScanStage] = useState('idle');
  const [status, setStatus] = useState('Ready to scan');
  const [loading, setLoading] = useState(true);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraStreamRef = useRef(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    let active = true;
    const loadStaff = async () => {
      try {
        const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}`, {
          headers: authHeaders(),
        });
        const data = await readApiJson(response);
        if (!response.ok || !Array.isArray(data)) {
          throw new Error(data.message || 'Staff could not be loaded.');
        }
        if (active) setStaff(data);
      } catch (error) {
        if (active) setStatus(error.message || 'Staff could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadStaff();
    return () => { active = false; };
  }, [restaurantId]);

  // ===== CAMERA FUNCTIONS =====
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
        setScanStage('scanning');
        setStatus('👁️ Looking for face... Please look at the camera');
        detectFace();
      }
    } catch {
      setStatus('❌ Camera access denied');
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    setCameraActive(false);
  };

  const detectFace = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Simulate face detection (replace with actual face detection)
    const faceFound = Math.random() > 0.3;

    if (faceFound) {
      setScanStage('captured');
      setStatus('✅ Face detected! Click "Capture Face" to register.');
    } else {
      setTimeout(detectFace, 500);
    }
  };

  const captureFace = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = canvas.toDataURL('image/jpeg', 0.8);
    setCapturedImage(imageData);

    // Simulate face descriptor
    const faceDescriptor = Array.from({ length: 128 }, () => Math.random());

    setNewStaff(prev => ({
      ...prev,
      faceData: imageData,
      faceDescriptor: faceDescriptor
    }));

    setStatus('✅ Face captured successfully!');
    setScanStage('captured');
    stopCamera();
  };

  // ===== STAFF CRUD =====
  const registerStaff = async () => {
    if (!newStaff.name.trim()) {
      alert('Please enter staff name');
      return;
    }
    if (!newStaff.faceData) {
      alert('Please capture face first');
      return;
    }
    if (!/^\d{6,12}$/.test(newStaff.pin)) {
      alert('Please enter a staff PIN with 6–12 digits');
      return;
    }

    const member = {
      id: `EMP-${Date.now()}`,
      name: newStaff.name.trim(),
      role: newStaff.role || 'Staff',
      phone: newStaff.phone || '',
      pin: newStaff.pin,
      shift: newStaff.shift,
      faceData: newStaff.faceData,
      faceDescriptor: newStaff.faceDescriptor,
      eyeColor: newStaff.eyeColor,
      hasLenses: newStaff.hasLenses,
      registrationDate: new Date().toISOString(),
      status: 'Active'
    };

    try {
      const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ member }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Staff could not be saved.');
      setStaff((current) => [...current.filter((item) => String(item.id) !== String(data.member.id)), data.member]);
    } catch (error) {
      setStatus(error.message || 'Staff could not be saved.');
      return;
    }

    // Reset
    setNewStaff({ name: '', role: '', phone: '', pin: '', shift: 'Morning', faceData: null, faceDescriptor: null, eyeColor: 'Brown', hasLenses: false });
    setCapturedImage(null);
    setScanStage('idle');
    setShowModal(false);
    stopCamera();

    alert(`✅ ${member.name} registered successfully!`);
  };

  const removeStaff = async (id) => {
    if (!confirm('Remove this staff member?')) return;
    try {
      const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Staff could not be removed.');
      setStaff((current) => current.filter((member) => String(member.id) !== String(id)));
    } catch (error) {
      setStatus(error.message || 'Staff could not be removed.');
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>👥 Staff Management</h2>
        <button style={styles.addBtn} onClick={() => navigate(`/manager/orders/${encodeURIComponent(restaurantId)}`)}>
          <i className="bi bi-receipt"></i> Restaurant Orders
        </button>
        <button style={styles.addBtn} onClick={() => navigate(`/payments/${encodeURIComponent(restaurantId)}`)}>
          <i className="bi bi-credit-card"></i> Payment Verification
        </button>
        <button style={styles.addBtn} onClick={() => setShowModal(true)}>
          <i className="bi-plus"></i> Add Staff
        </button>
      </div>

      {/* Stats */}
      {loading && <p style={styles.emptyText}>Loading staff...</p>}
      <div style={styles.statsRow}>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Total Staff</span>
          <span style={styles.statValue}>{staff.length}</span>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>With Face Data</span>
          <span style={styles.statValue}>{staff.filter(s => s.faceData).length}</span>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Active</span>
          <span style={styles.statValue}>{staff.filter(s => s.status === 'Active').length}</span>
        </div>
      </div>

      {/* Staff List */}
      <div style={styles.staffList}>
        {staff.length === 0 ? (
          <p style={styles.emptyText}>No staff registered. Click "Add Staff" to register your first team member.</p>
        ) : (
          staff.map(member => (
            <div key={member.id} style={styles.staffCard}>
              <div style={styles.staffAvatar}>
                {member.faceData ? (
                  <img src={member.faceData} alt={member.name} style={styles.facePreview} />
                ) : (
                  <i className="bi-person" style={{ fontSize: '24px' }}></i>
                )}
              </div>
              <div style={styles.staffInfo}>
                <div style={styles.staffName}>{member.name}</div>
                <div style={styles.staffRole}>{member.role}</div>
                <div style={styles.staffDetails}>
                  <span>📱 {member.phone || 'No phone'}</span>
                  <span>⏰ {member.shift}</span>
                </div>
              </div>
              <div style={styles.staffStatus}>
                <span style={{
                  ...styles.statusBadge,
                  background: member.status === 'Active' ? '#10B98120' : '#EF444420',
                  color: member.status === 'Active' ? '#10B981' : '#EF4444'
                }}>
                  {member.status || 'Active'}
                </span>
                <button style={styles.deleteBtn} onClick={() => removeStaff(member.id)}>
                  <i className="bi-trash"></i>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Staff Modal */}
      {showModal && (
        <div style={styles.modalOverlay} onClick={() => { stopCamera(); setShowModal(false); }}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>📝 Register Staff</h3>
              <button style={styles.modalClose} onClick={() => { stopCamera(); setShowModal(false); }}>✕</button>
            </div>

            <div style={styles.modalBody}>
              {/* Camera Section */}
              <div style={styles.cameraSection}>
                <div style={styles.videoContainer}>
                  <video ref={videoRef} style={styles.video} autoPlay playsInline />
                  <canvas ref={canvasRef} style={styles.canvas} />

                  {scanStage === 'scanning' && (
                    <div style={styles.scanOverlay}>
                      <div style={styles.scanningFrame}></div>
                      <p style={styles.scanText}>🔍 Scanning face...</p>
                    </div>
                  )}

                  {scanStage === 'captured' && capturedImage && (
                    <div style={styles.facePreviewContainer}>
                      <img src={capturedImage} alt="Captured Face" style={styles.faceCapturePreview} />
                      <p style={styles.faceLabel}>✅ Face Captured</p>
                    </div>
                  )}
                </div>

                <div style={styles.statusContainer}>
                  <p style={styles.statusText}>{status}</p>
                </div>

                <div style={styles.cameraControls}>
                  {!cameraActive ? (
                    <button style={styles.startBtn} onClick={startCamera}>
                      <i className="bi-camera"></i> Start Camera
                    </button>
                  ) : scanStage === 'captured' ? (
                    <button style={styles.captureBtn} onClick={captureFace}>
                      <i className="bi-check2"></i> Capture Face
                    </button>
                  ) : (
                    <button style={styles.stopBtn} onClick={stopCamera}>
                      <i className="bi-x"></i> Stop Camera
                    </button>
                  )}
                </div>
              </div>

              {/* Staff Details Form */}
              <div style={styles.formSection}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Full Name *</label>
                  <input
                    type="text"
                    style={styles.formInput}
                    placeholder="e.g., Hana Kebede"
                    value={newStaff.name}
                    onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>6–12 Digit PIN *</label>
                  <input
                    type="password"
                    maxLength="4"
                    style={styles.formInput}
                    placeholder="e.g., 1234"
                    value={newStaff.pin}
                    onChange={(e) => setNewStaff({ ...newStaff, pin: e.target.value.replace(/\D/g, '').slice(0, 12) })}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Role *</label>
                  <select
                    style={styles.formSelect}
                    value={newStaff.role}
                    onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                  >
                    <option value="">Select Role</option>
                    <option value="Waiter">Waiter</option>
                    <option value="Cashier">Cashier</option>
                    <option value="Chef">Chef</option>
                    <option value="Manager">Manager</option>
                    <option value="Bartender">Bartender</option>
                    <option value="Kitchen Staff">Kitchen Staff</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Shift</label>
                  <select
                    style={styles.formSelect}
                    value={newStaff.shift}
                    onChange={(e) => setNewStaff({ ...newStaff, shift: e.target.value })}
                  >
                    <option value="Morning">Morning (8:00 - 16:00)</option>
                    <option value="Night">Night (16:00 - 00:00)</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Phone (Optional)</label>
                  <input
                    type="tel"
                    style={styles.formInput}
                    placeholder="e.g., 0912345678"
                    value={newStaff.phone}
                    onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  />
                </div>

                <div style={styles.formActions}>
                  <button style={styles.cancelBtn} onClick={() => { stopCamera(); setShowModal(false); }}>Cancel</button>
                  <button
                    style={{
                      ...styles.registerBtn,
                      opacity: (!newStaff.faceData || !newStaff.name || !newStaff.pin) ? 0.5 : 1
                    }}
                    onClick={registerStaff}
                    disabled={!newStaff.faceData || !newStaff.name || !newStaff.pin}
                  >
                    <i className="bi-check2"></i> Register Staff
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes scanPulse {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.8; }
          50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.4; }
          100% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
};

const styles = {
  container: { maxWidth: '1200px', margin: '0 auto', padding: '20px', fontFamily: "'Inter', sans-serif" },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' },
  title: { margin: 0, fontSize: '24px', fontWeight: 700, color: '#0F172A' },
  addBtn: { padding: '10px 20px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #2563EB, #7C3AED)', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px', marginBottom: '20px' },
  statCard: { background: '#FFFFFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', textAlign: 'center' },
  statLabel: { display: 'block', fontSize: '12px', color: '#64748B', marginBottom: '4px' },
  statValue: { fontSize: '24px', fontWeight: 700, color: '#0F172A' },
  staffList: { display: 'grid', gap: '10px' },
  staffCard: { display: 'flex', alignItems: 'center', gap: '16px', padding: '12px 16px', background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0' },
  staffAvatar: { width: '48px', height: '48px', borderRadius: '50%', background: 'linear-gradient(135deg, #2563EB, #7C3AED)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', overflow: 'hidden', flexShrink: 0 },
  facePreview: { width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' },
  staffInfo: { flex: 1 },
  staffName: { fontSize: '16px', fontWeight: 600, color: '#0F172A' },
  staffRole: { fontSize: '13px', color: '#64748B' },
  staffDetails: { display: 'flex', gap: '12px', marginTop: '4px', fontSize: '12px', color: '#94A3B8', flexWrap: 'wrap' },
  staffStatus: { display: 'flex', alignItems: 'center', gap: '8px' },
  statusBadge: { padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 600 },
  deleteBtn: { padding: '6px', borderRadius: '6px', border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer' },
  emptyText: { textAlign: 'center', padding: '40px', color: '#94A3B8', fontSize: '14px' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' },
  modal: { background: '#FFFFFF', borderRadius: '16px', maxWidth: '800px', width: '100%', maxHeight: '90vh', overflow: 'hidden', boxShadow: '0 24px 80px rgba(0,0,0,0.2)' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #E2E8F0' },
  modalTitle: { margin: 0, fontSize: '18px', fontWeight: 700, color: '#0F172A' },
  modalClose: { background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#94A3B8', padding: '4px' },
  modalBody: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', padding: '24px', maxHeight: 'calc(90vh - 80px)', overflowY: 'auto' },
  cameraSection: { display: 'flex', flexDirection: 'column', gap: '12px' },
  videoContainer: { position: 'relative', backgroundColor: '#0F172A', borderRadius: '12px', overflow: 'hidden', aspectRatio: '4/3', minHeight: '240px' },
  video: { width: '100%', height: '100%', objectFit: 'cover' },
  canvas: { display: 'none' },
  scanOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)' },
  scanningFrame: { border: '2px solid #2563EB', borderRadius: '50%', width: '120px', height: '120px', animation: 'scanPulse 1.5s ease-in-out infinite' },
  scanText: { color: '#fff', fontSize: '14px', marginTop: '16px', fontWeight: 500 },
  facePreviewContainer: { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' },
  faceCapturePreview: { width: '120px', height: '120px', borderRadius: '50%', border: '3px solid #10B981', objectFit: 'cover' },
  faceLabel: { color: '#fff', fontSize: '14px', fontWeight: 600, marginTop: '8px' },
  statusContainer: { padding: '8px 12px', background: '#F8FAFC', borderRadius: '8px', textAlign: 'center' },
  statusText: { margin: 0, fontSize: '13px', color: '#64748B' },
  cameraControls: { display: 'flex', gap: '8px' },
  startBtn: { flex: 1, padding: '10px', borderRadius: '8px', border: 'none', background: '#2563EB', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  captureBtn: { flex: 1, padding: '10px', borderRadius: '8px', border: 'none', background: '#10B981', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  stopBtn: { flex: 1, padding: '10px', borderRadius: '8px', border: 'none', background: '#EF4444', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  formSection: { display: 'flex', flexDirection: 'column', gap: '16px' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '4px' },
  formLabel: { fontSize: '13px', fontWeight: 600, color: '#0F172A' },
  formInput: { padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '14px', outline: 'none' },
  formSelect: { padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '14px', outline: 'none', background: '#fff' },
  formActions: { display: 'flex', gap: '8px', marginTop: '8px' },
  cancelBtn: { flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'transparent', color: '#64748B', fontWeight: 600, cursor: 'pointer', fontSize: '14px' },
  registerBtn: { flex: 2, padding: '10px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #2563EB, #7C3AED)', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }
};

export default StaffManagement;