 import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
 import { BACKEND, readApiJson } from "../lib/config";

export default function StaffCheckin() {
  const { restaurantId, employeeId } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState("checkin");
  const [message, setMessage] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [staffToken, setStaffToken] = useState("");
  const [correctionRequested, setCorrectionRequested] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`).then(readApiJson),
      fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/public`).then(readApiJson),
    ]).then(([restaurantData, staffData]) => {
      if (!active) return;
      if (!staffData.success || !Array.isArray(staffData.staff)) throw new Error(staffData.message || "Staff could not be loaded.");
      setRestaurant(restaurantData);
      setEmployee(staffData.staff.find((staff) => String(staff.id) === String(employeeId)) || null);
    }).catch((error) => {
      if (active) setMessage(error.message || "Staff check-in data could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [restaurantId, employeeId]);

  const verifyPin = async (event) => {
    event.preventDefault();
    if (!employee || !/^\d{4,12}$/.test(staffPin)) {
      setMessage("Enter your staff PIN.");
      return;
    }
    setIsSubmitting(true);
    try {
      const loginResponse = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: employee.id, pin: staffPin }),
      });
      const loginData = await readApiJson(loginResponse);
      if (!loginResponse.ok || !loginData.success) throw new Error(loginData.message || "Staff authentication failed.");
      const attendanceResponse = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}/today`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      const attendanceData = await readApiJson(attendanceResponse);
      if (!attendanceResponse.ok || !attendanceData.success) throw new Error(attendanceData.message || "Attendance status could not be loaded.");
      const record = attendanceData.records.find((row) =>
        String(row.staff_id || row.staffId) === String(employee.id)
      ) || null;
      setStaffToken(loginData.token);
      setStaffPin("");
      setCorrectionRequested(Boolean(record?.correction_requested || record?.correctionRequested));
      if (!record) {
        setAction("checkin");
        setMessage("");
      } else if (record.checked_out || record.checkedOut) {
        setAction("done");
        setMessage(`✅ Shift completed. Checked out at ${record.checkOutTime || record.check_out_at}`);
      } else if (record.break_start_at || record.breakStart) {
        setAction("break");
        setMessage(`☕ On break since ${record.breakStart || record.break_start_at}`);
      } else {
        setAction("checkout");
        setMessage(`✅ Checked in at ${record.checkInTime || record.check_in_at || record.time}`);
      }
    } catch (error) {
      setMessage(error.message || "Staff authentication failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitAttendance = async (attendanceAction) => {
    if (!staffToken) {
      setMessage("Authenticate with your staff PIN before recording attendance.");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ action: attendanceAction }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || "Attendance could not be updated.");
      const record = data.record;
      if (attendanceAction === "check-in") {
        setAction("checkout");
        setMessage(`✅ Checked in at ${record.checkInTime || record.time}`);
      } else if (attendanceAction === "check-out") {
        setAction("done");
        setMessage(`✅ Shift completed. Checked out at ${record.checkOutTime || record.time}`);
      } else if (attendanceAction === "break-start") {
        setAction("break");
        setMessage(`☕ On break since ${record.breakStart || record.break_start_at}`);
      } else if (attendanceAction === "break-end") {
        setAction("checkout");
        setMessage("✅ Break ended.");
      } else {
        setCorrectionRequested(true);
        setMessage("✅ Correction request sent to your manager.");
      }
    } catch (error) {
      setMessage(error.message || "Attendance could not be updated.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div style={styles.container}><p style={styles.loading}>Loading...</p></div>;

  if (!restaurant || !employee) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>Invalid QR Code</h1>
          <p>This QR code is not valid. Please contact your manager.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.bgImage}></div>
      <div style={styles.overlay}></div>
      <div style={styles.content}>
        <div style={styles.card}>
          <div style={styles.header}>
            <span style={styles.logo}>🍽️</span>
            <h1 style={styles.restaurantName}>{restaurant.name}</h1>
            <p style={styles.subtitle}>Staff Check-in</p>
          </div>
          <div style={styles.employeeInfo}>
            <div style={styles.avatar}>👤</div>
            <h2 style={styles.employeeName}>{employee.name}</h2>
            <p style={styles.employeeRole}>{employee.role} • {employee.shift} Shift</p>
            <p style={styles.employeeId}>ID: {employee.id}</p>
          </div>

          {!staffToken ? (
            <form style={styles.actions} onSubmit={verifyPin}>
              <label htmlFor="staff-checkin-pin" style={styles.statusMsg}>Enter your staff PIN</label>
              <input
                id="staff-checkin-pin"
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                value={staffPin}
                onChange={(event) => setStaffPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                style={{ padding: 12, borderRadius: 8, border: "1px solid #A79E90", fontSize: 18, textAlign: "center" }}
              />
              {message && <p role="alert" style={styles.statusMsg}>{message}</p>}
              <button style={styles.checkinBtn} type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Verifying..." : "Verify PIN"}
              </button>
            </form>
          ) : action === "checkin" && (
            <div style={styles.actions}>
              {message && <p role="alert" style={styles.statusMsg}>{message}</p>}
              <button style={styles.checkinBtn} disabled={isSubmitting} onClick={() => submitAttendance("check-in")}>✅ Start Shift</button>
            </div>
          )}
          {staffToken && action === "checkout" && (
            <div style={styles.actions}>
              <p style={styles.statusMsg}>{message}</p>
              <button style={styles.breakBtn} disabled={isSubmitting} onClick={() => submitAttendance("break-start")}>☕ Start Break</button>
              <button style={styles.checkoutBtn} disabled={isSubmitting} onClick={() => submitAttendance("check-out")}>🚪 End Shift</button>
              {!correctionRequested && (
                <button style={styles.correctionBtn} disabled={isSubmitting} onClick={() => submitAttendance("correction-request")}>📝 Request Correction</button>
              )}
            </div>
          )}
          {staffToken && action === "break" && (
            <div style={styles.actions}>
              <p style={styles.statusMsg}>{message}</p>
              <button style={styles.checkinBtn} disabled={isSubmitting} onClick={() => submitAttendance("break-end")}>✅ Return from Break</button>
            </div>
          )}
          {staffToken && action === "done" && (
            <div style={styles.actions}>
              <p style={styles.doneMsg}>{message}</p>
              <button style={styles.backBtn} onClick={() => navigate(`/`)}>← Back to Home</button>
            </div>
          )}
          <div style={styles.footer}>
            <p style={styles.footerText}>Time: {new Date().toLocaleString()}</p>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}

const styles = {
  container: { minHeight:"100vh", width:"100vw", position:"relative", fontFamily:"'Inter', Arial, sans-serif", backgroundColor:"#0B0B0D", display:"flex", justifyContent:"center", alignItems:"center" },
  bgImage: { position:"absolute", inset:0, width:"100%", height:"100%", backgroundImage:"url('/digital-menu.jpg')", backgroundSize:"cover", backgroundPosition:"center", filter:"saturate(0.7) brightness(0.45)", zIndex:0 },
  overlay: { position:"absolute", inset:0, background:"rgba(11,11,13,0.75)", zIndex:1 },
  content: { position:"relative", zIndex:2, width:"100%", maxWidth:"480px", padding:"20px", animation:"fadeIn 0.5s ease" },
  card: { background:"rgba(255,255,255,0.04)", backdropFilter:"blur(20px)", border:"1px solid rgba(255,255,255,0.07)", borderRadius:"24px", padding:"40px 32px", boxShadow:"0 30px 80px rgba(0,0,0,0.55)", textAlign:"center" },
  header: { marginBottom:"24px" },
  logo: { fontSize:"48px", display:"block", marginBottom:"4px" },
  restaurantName: { fontFamily:"'Fraunces', serif", fontSize:"24px", fontWeight:600, color:"#F5F1EA", margin:0 },
  subtitle: { color:"#D4AF7A", fontSize:"14px", fontWeight:600, letterSpacing:"1px", textTransform:"uppercase", margin:"4px 0 0" },
  employeeInfo: { marginBottom:"24px" },
  avatar: { fontSize:"56px", marginBottom:"8px" },
  employeeName: { color:"#F5F1EA", fontSize:"22px", fontWeight:600, margin:0 },
  employeeRole: { color:"#A79E90", fontSize:"14px", margin:"4px 0" },
  employeeId: { color:"#D4AF7A", fontSize:"13px", fontWeight:500 },
  actions: { display:"flex", flexDirection:"column", gap:"12px" },
  checkinBtn: { padding:"14px", borderRadius:"12px", border:"none", background:"linear-gradient(135deg, #22c55e, #16a34a)", color:"#fff", fontSize:"16px", fontWeight:700, cursor:"pointer" },
  checkoutBtn: { padding:"14px", borderRadius:"12px", border:"none", background:"linear-gradient(135deg, #3b82f6, #2563eb)", color:"#fff", fontSize:"16px", fontWeight:700, cursor:"pointer" },
  breakBtn: { padding:"14px", borderRadius:"12px", border:"none", background:"linear-gradient(135deg, #fbbf24, #f59e0b)", color:"#191410", fontSize:"16px", fontWeight:700, cursor:"pointer" },
  correctionBtn: { padding:"14px", borderRadius:"12px", border:"none", background:"linear-gradient(135deg, #8b5cf6, #6d28d9)", color:"#fff", fontSize:"16px", fontWeight:700, cursor:"pointer" },
  backBtn: { padding:"12px", borderRadius:"10px", border:"1px solid rgba(255,255,255,0.1)", background:"transparent", color:"#A79E90", fontSize:"14px", cursor:"pointer" },
  statusMsg: { color:"#F5F1EA", fontSize:"15px", fontWeight:500, padding:"12px", background:"rgba(255,255,255,0.05)", borderRadius:"10px" },
  doneMsg: { color:"#4ade80", fontSize:"16px", fontWeight:600, padding:"12px", background:"rgba(74,222,128,0.1)", borderRadius:"10px" },
  footer: { marginTop:"20px" },
  footerText: { color:"#A79E90", fontSize:"13px", margin:0 },
  loading: { color:"#F5F1EA", textAlign:"center", fontSize:"18px" },
};