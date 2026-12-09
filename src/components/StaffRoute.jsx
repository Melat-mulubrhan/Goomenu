import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { BACKEND, authHeaders, clearAuth, readApiJson } from "../lib/config";

export default function StaffRoute({ allowedRoles, allowOwner = false, denyAdmin = false, children }) {
  const { restaurantId, waiterId } = useParams();
  
  const [status, setStatus] = useState("checking");
  const [staffId, setStaffId] = useState("");
  const allowedRolesKey = allowedRoles.join(",");

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const token = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
      if (!token) {
        if (active) setStatus("denied");
        return;
      }
      try {
        const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/session`, {
          headers: authHeaders(),
        });
        const data = await readApiJson(response);
        const role = data.principalRole;
        const roleAllowed = allowedRolesKey.split(",").includes(role) ||
          (allowOwner && role === "owner") ||
          (allowOwner && !denyAdmin && role === "admin");
        if (!response.ok || !data.success ||
            !roleAllowed) {
          throw new Error("This account cannot access that staff dashboard.");
        }
        const id = data.staff?.id || "";
        if (waiterId && id && String(waiterId) !== String(id)) {
          if (active) {
            setStaffId(id);
            setStatus("wrong-staff-route");
          }
          return;
        }
        if (active) setStatus("allowed");
      } catch {
        clearAuth();
        if (active) setStatus("denied");
      }
    };
    verify();
    return () => { active = false; };
  }, [restaurantId, waiterId, allowedRolesKey, allowOwner, denyAdmin]);

  if (status === "checking") {
    return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "Inter, sans-serif" }}>Checking staff session…</main>;
  }
  if (status === "wrong-staff-route" && staffId) {
    return <Navigate to={`/waiter/${encodeURIComponent(restaurantId)}/${encodeURIComponent(staffId)}`} replace />;
  }
  if (status === "denied") {
    return <Navigate to={`/staff-login/${encodeURIComponent(restaurantId)}`} replace />;
  }
  return status === "allowed" ? children : null;
}
