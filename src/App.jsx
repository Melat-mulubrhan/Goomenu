import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { LanguageProvider } from "./context/LanguageContext";
import { NotificationProvider } from "./context/NotificationContext";
const Home = lazy(() => import("./pages/Home"));
const Register = lazy(() => import("./pages/Register"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const CustomerMenu = lazy(() => import("./pages/CustomerMenu"));
const OwnerDashboard = lazy(() => import("./pages/OwnerDashboard"));
const OwnerLogin = lazy(() => import("./pages/OwnerLogin"));
const OwnerForgotPassword = lazy(() => import("./pages/OwnerForgotPassword"));
const MenuGenerator = lazy(() => import("./pages/MenuGenerator"));
const OwnerQRGenerator = lazy(() => import("./pages/OwnerQrGenerator"));
const AttendanceCheckin = lazy(() => import("./pages/AttendanceCheckin"));
const StaffManagement = lazy(() => import("./pages/StaffManagement"));
const StaffCheckin = lazy(() => import("./pages/StaffCheckin"));
const WaiterDashboard = lazy(() => import("./pages/WaiterDashboard"));
const RealAttendanceQR = lazy(() => import("./pages/RealAttendanceQR"));
const AttendancePage = lazy(() => import("./pages/AttendancePage"));
const FaceTest = lazy(() => import("./pages/FaceTest"));
const AttendanceLogin = lazy(() => import("./pages/AttendanceLogin"));
const QRPrintPage = lazy(() => import("./pages/QRPrintPage"));
const AttendanceReview = lazy(() => import("./pages/AttendanceReview"));
const WaiterQRPage = lazy(() => import("./pages/WaiterQRPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AttendanceScanner = lazy(() => import("./components/AttendanceScanner"));
const KitchenDashboard = lazy(() => import("./pages/KitchenDashboard"));
const PaymentVerification = lazy(() => import("./pages/PaymentVerification"));
import StaffLogin from "./pages/StaffLogin";
import StaffRoute from "./components/StaffRoute";

export default function App() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/service-worker.js").catch((err) => {
      console.log("Service worker registration failed:", err);
    });
  }, []);

  return (
    <LanguageProvider>
      <NotificationProvider>
        <Suspense fallback={<div role="status" style={{ padding: 24 }}>Loading…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/owner-forgot-password/:restaurantId" element={<OwnerForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />

          <Route path="/menu-generator" element={<MenuGenerator />} />
          <Route path="/owner-generator" element={<OwnerQRGenerator />} />
          <Route path="/menu/:restaurantId/:tableId" element={<CustomerMenu />} />
          <Route path="/menu/:restaurantId" element={<CustomerMenu />} />
          <Route path="/menu" element={<Navigate to="/" replace />} />

          <Route path="/owner/:restaurantId" element={<OwnerDashboard />} />
          <Route path="/owner" element={<Navigate to="/" replace />} />
          <Route path="/owner-login/:restaurantId" element={<OwnerLogin />} />
          <Route path="/owner-login" element={<Navigate to="/" replace />} />

          <Route path="/kitchen/:restaurantId" element={
            <StaffRoute allowedRoles={["kitchen"]} allowOwner>
              <KitchenDashboard />
            </StaffRoute>
          } />
          <Route path="/kitchen" element={<Navigate to="/" replace />} />
          <Route path="/staff-login/:restaurantId" element={<StaffLogin />} />

          <Route path="/staff/:restaurantId" element={
            <StaffRoute allowedRoles={["manager"]} allowOwner>
              <StaffManagement />
            </StaffRoute>
          } />
          <Route path="/manager/orders/:restaurantId" element={
            <StaffRoute allowedRoles={["manager"]} allowOwner denyAdmin>
              <KitchenDashboard managerMode />
            </StaffRoute>
          } />
          <Route path="/payments/:restaurantId" element={
            <StaffRoute allowedRoles={["manager"]} allowOwner denyAdmin>
              <PaymentVerification />
            </StaffRoute>
          } />
          <Route path="/staff" element={<Navigate to="/" replace />} />
          <Route path="/staff-checkin/:restaurantId/:employeeId" element={<StaffCheckin />} />
          <Route path="/staff-checkin" element={<Navigate to="/" replace />} />

          <Route path="/waiter/:restaurantId/:waiterId" element={
            <StaffRoute allowedRoles={["waiter"]}>
              <WaiterDashboard />
            </StaffRoute>
          } />
          <Route path="/waiter/:restaurantId" element={
            <StaffRoute allowedRoles={["waiter"]}>
              <WaiterDashboard />
            </StaffRoute>
          } />
          <Route path="/waiter" element={<Navigate to="/" replace />} />
          <Route path="/waiter-qr/:restaurantId/:waiterId" element={<WaiterQRPage />} />

          <Route path="/attendance/review/:restaurantId" element={<AttendanceReview />} />
          <Route path="/attendance/review" element={<Navigate to="/" replace />} />
          <Route path="/attendance/checkin/:restaurantId" element={<AttendanceCheckin />} />
          <Route path="/attendance/login/:restaurantId" element={<AttendanceLogin />} />
          <Route path="/attendance/login" element={<Navigate to="/" replace />} />
          <Route path="/attendance/eye" element={<AttendancePage />} />
          <Route path="/attendance/scan" element={<AttendanceScanner />} />
          <Route path="/attendance-qr/:restaurantId" element={<RealAttendanceQR />} />
          <Route path="/attendance-qr" element={<Navigate to="/" replace />} />
          <Route path="/attendance" element={<Navigate to="/" replace />} />
          <Route path="/face-test" element={<FaceTest />} />

          <Route path="/qr/print/:restaurantId" element={<QRPrintPage />} />
          <Route path="/qr/print" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </NotificationProvider>
    </LanguageProvider>
  );
}
