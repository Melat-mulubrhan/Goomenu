   import WaiterReports from './WaiterReports';  
import  { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from "qrcode.react";
import { useNotifications } from '../context/useNotifications';
import { useTranslation } from '../context/useTranslation';
import { BACKEND, authHeaders, clearAuth, hashPin, publicMenuUrl, getAppOrigin } from "../lib/config";
import { createAuthAwareFetch, createSessionExpiredHandler } from "../lib/dashboardAuth";
import {
  ALL_MENU_CATEGORIES,
  collectMenuCategories,
  filterMenuItemsByCategory,
  getMenuItemCategory,
  UNCATEGORIZED_MENU_CATEGORY,
} from "../lib/menuCategories";
import { normalizeCustomerReviews, summarizeReviews } from "../lib/reviewSummary";
import {
  buildOwnerDashboardStats,
  getConfirmedPaymentDetails,
} from "../lib/ownerDashboardAnalytics";
import PaymentVerification from "./PaymentVerification";

import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell,
} from "recharts";

const gold = "#9A6A45";
 
const teal = "#8B6A56";
const pink = "#A56E52";
const green = "#477A58";
const red = "#A33D32";
const yellow = "#A87832";
const ember = "#9A6A45";
const ink = "#211A17";

const blue = "#7A5035";
const getTableNumber = (table) => {
  const number = Number(table?.table_number ?? table?.tableNumber);
  if (Number.isSafeInteger(number) && number > 0) return number;
  const match = String(table?.name || "").trim().match(/^Table\s+(\d+)$/i);
  return match ? Number(match[1]) : null;
};
const normalizeOrderStatus = (status) => {
  const normalized = String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  return normalized === "cooking" ? "preparing" : normalized;
};
const getOrderCreatedAt = (order) => order.created_at || order.createdAt || order.timestamp || null;
const nextTableNumber = (tables) => Math.max(0, ...tables.map(getTableNumber).filter(Number.isSafeInteger)) + 1;
const blueDark = "#5C3927";
const orange = "#9A6A45";
const purple = "#80604D";
 
   
 
 

const PIE_COLORS = [blue, green, orange, purple, pink, teal, yellow];
const LOCAL_AUTH_BYPASS = import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === "true";
const createUniqueId = () => crypto.randomUUID();

 
 
 
  

export default function RestaurantDashboard() {
  const { restaurantId } = useParams();
  const API = BACKEND;
  const isAdmin = Boolean(localStorage.getItem("isAdmin") || sessionStorage.getItem("isAdmin"));
   const {
     sendNotification,
     playSound,
     stopAllSounds,
     soundEnabled,
   } = useNotifications();
   const pendingOrderSoundTimer = useRef(null);
   const pendingOrderIds = useRef(new Set());
   const refreshOrdersRef = useRef(null);
   const ordersLoadAttemptedRef = useRef(false);
const [notifications, setNotifications] = useState([]);
const addNotification = (type, message) => {
  const newNotif = {
    id: createUniqueId(),
    type,
    icon: type === 'order' ? 'bag' : type === 'feedback' ? 'star' : 'gear',
    message,
    time: 'Just now',
    read: false,
  };
  setNotifications(prev => [newNotif, ...prev]);
};
useState([]);
useState('');
useState('');
useState(0);
 
useState({});
const [editingStaffId, setEditingStaffId] = useState(null);
const [editStaffData, setEditStaffData] = useState({
  name: '',
  role: '',
  monthlySalary: '',
  dailyRate: "",
  phone: '',
  pin: ''
});
 
 const handlePhotoUpload = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  
  if (!file.type.startsWith('image/')) {
    alert('Please select an image file');
    return;
  }
  
  if (file.size > 5 * 1024 * 1024) {
    alert('Image must be less than 5MB');
    return;
  }
  
  const reader = new FileReader();
  reader.onload = (event) => {
    const imageData = event.target.result;
    setProfilePhoto(imageData);
    setProfilePhotoPreview(imageData);
    setLocalPhoto(imageData);
    localStorage.setItem(`profilePhoto-${restaurantId}`, imageData);
    addNotification('system', '✅ Profile photo updated!');
  };
  reader.readAsDataURL(file);
};
 
    const saveMenuToStorage = async (updatedFoods, updatedCategories = menuCategories) => {
  const categoriesToSave = collectMenuCategories(updatedCategories, updatedFoods)
    .filter((category) => category !== ALL_MENU_CATEGORIES && category !== UNCATEGORIZED_MENU_CATEGORY);
  const menuData = {
    restaurantId,
    foods: updatedFoods,
    categories: categoriesToSave,
    updatedAt: new Date().toISOString(),
  };

  try {
    const res = await dashboardFetch(`${API}/api/menu/${encodeURIComponent(restaurantId)}`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ foods: updatedFoods, categories: categoriesToSave }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      addNotification("system", data.message || "Menu could not be saved to the server.");
      return false;
    }
    localStorage.setItem(`menu-${restaurantId}`, JSON.stringify(menuData));
    localStorage.setItem(`menu-backup-${restaurantId}`, JSON.stringify(menuData));
    setFoods(updatedFoods);
    setMenuCategories(categoriesToSave);
    addNotification("system", `✅ Menu updated! (${updatedFoods.length} items)`);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
    return true;
  } catch (e) {
    console.warn("Backend menu save failed:", e);
    addNotification("system", "Menu could not be saved. Check your connection and try again.");
    return false;
  }
};

  const [, setProfilePhoto] = useState(() => localStorage.getItem(`profilePhoto-${restaurantId}`));
const [profilePhotoPreview, setProfilePhotoPreview] = useState(() => localStorage.getItem(`profilePhoto-${restaurantId}`));
const [localPhoto, setLocalPhoto] = useState(() => localStorage.getItem(`profilePhoto-${restaurantId}`));
  const [formData, setFormData] = useState({ name: "", email: "", phone: "" });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState("");
 const [showRevenueReport, setShowRevenueReport] = useState(false);
const [revenueReportData, setRevenueReportData] = useState([]);
const [reportStartDate, setReportStartDate] = useState(() => {
  const d = new Date();
  d.setDate(d.getDate() - 30); // Default: last 30 days
  return d.toISOString().split('T')[0];
});
const [reportEndDate, setReportEndDate] = useState(() => {
  return new Date().toISOString().split('T')[0];
});


const [verificationCode, setVerificationCode] = useState('');
const [generatedCode, setGeneratedCode] = useState('');
const [show2FASetup, setShow2FASetup] = useState(false);
const [twoFAStep, setTwoFAStep] = useState('setup'); // 'setup' | 'verify' | 'done'
useState(false);
  const navigate = useNavigate();
  const handleLogout = () => {
    clearAuth();
    ["ownerLoggedIn", "rememberedRestaurant", "currentUser", "isAdmin"].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
    navigate(isAdmin ? "/admin-login" : "/", { replace: true });
  };
  const sessionExpiredHandler = useMemo(
    () => createSessionExpiredHandler({
      clearAuth,
      localStorage,
      sessionStorage,
      navigate,
      restaurantId,
      isAdmin,
    }),
    [navigate, restaurantId, isAdmin]
  );
  const dashboardFetch = useMemo(
    () => createAuthAwareFetch((...args) => globalThis.fetch(...args), sessionExpiredHandler),
    [sessionExpiredHandler]
  );
  // ===== AUTH GUARD: redirect to login if not authenticated =====
useEffect(() => {
  const ownerLoggedIn = localStorage.getItem("ownerLoggedIn") || sessionStorage.getItem("ownerLoggedIn");

  if (!ownerLoggedIn && !isAdmin && !LOCAL_AUTH_BYPASS) {
    navigate(`/owner-login/${restaurantId}`, { replace: true });
    return;
  }

  const rememberedRestaurant = JSON.parse(
    localStorage.getItem("rememberedRestaurant") || "null"
  );

  if (!isAdmin && rememberedRestaurant && String(rememberedRestaurant.id) !== String(restaurantId)) {
    localStorage.removeItem("ownerLoggedIn");
    sessionStorage.removeItem("ownerLoggedIn");
    navigate(`/owner-login/${restaurantId}`, { replace: true });
  }
}, [restaurantId, navigate, isAdmin]);

  // PROFILE FORM STATE
const [editItem, setEditItem] = useState(null);
const [editFormData, setEditFormData] = useState({ 
  name: "", 
  price: "", 
  description: "", 
  category: "",
  image: "",
});
const [showAddForm, setShowAddForm] = useState(false);
const [newItemData, setNewItemData] = useState({ 
  name: "", 
  price: "", 
  description: "", 
  category: "",
  image: "",
});
const [searchTerm, setSearchTerm] = useState("");
 const [currentPIN, setCurrentPIN] = useState("");
const [newPIN, setNewPIN] = useState("");
const [confirmPIN, setConfirmPIN] = useState("");
const [pinError, setPinError] = useState("");
const [pinSuccess, setPinSuccess] = useState("");
const [currentPassword, setCurrentPassword] = useState('');
const [newPassword, setNewPassword] = useState('');
const [confirmPassword, setConfirmPassword] = useState('');
const [passwordError, setPasswordError] = useState('');
const [passwordSuccess, setPasswordSuccess] = useState('');
const [showCurrentPassword, setShowCurrentPassword] = useState(false);
const [showNewPassword, setShowNewPassword] = useState(false);
const [showConfirmPassword, setShowConfirmPassword] = useState(false);
const [passwordStrength, setPasswordStrength] = useState(0);
const [passwordStrengthText, setPasswordStrengthText] = useState('');
  const [activeSettingsTab, setActiveSettingsTab] = useState('general');
   
const { t, language, setLanguage } = useTranslation();
 const [isDarkMode, setIsDarkMode] = useState(() => {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('menuNova_darkMode') === 'true';
});
const [activeView, setActiveView] = useState("Dashboard");
const [isSidebarOpen, setIsSidebarOpen] = useState(true);
const [isMobile, setIsMobile] = useState(false);
const [, setLoading] = useState(false);
const [searchQuery, setSearchQuery] = useState("");



const [showWaiterQR, setShowWaiterQR] = useState(false);
const [waiterQRData, setWaiterQRData] = useState(null);
const [, setSelectedWaiterForQR] = useState(null);
 
const [showNotifications, setShowNotifications] = useState(false);
useState(false);
const [showCommandPalette, setShowCommandPalette] = useState(false);
useState(false);
useState(true);
useState(null);
useState('week');
useState(87);
useState(() => Date.now());
useState(0);
useState(0);

useState(false);
useState([]);
const [selectedCategory, setSelectedCategory] = useState("All");
useState("All");
useState("Modern");
useState(null);
  
// Login History
useState([
  { date: "2024-01-15 09:30", device: "Chrome / Windows", ip: "192.168.1.1", status: "Successful" },
  { date: "2024-01-14 18:45", device: "Safari / MacOS", ip: "192.168.1.5", status: "Successful" },
  { date: "2024-01-13 22:10", device: "Edge / Windows", ip: "192.168.1.3", status: "Failed" },
]);
useState([
  { name: "Chrome - Windows", lastActive: "2024-01-15 09:30", current: true },
  { name: "Safari - iPhone", lastActive: "2024-01-14 20:15", current: false },
]);
const [, setRestaurantSettings] = useState({
  currency: "ETB",
  taxRate: 15,
  timezone: "Africa/Addis_Ababa",
  orderPrefix: "ORD",
  autoAcceptOrders: true,
  allowCustomerReviews: true,
  reservationEnabled: false,
});


// Backup Settings
const [backupSettings, setBackupSettings] = useState({
  autoBackup: true,
  backupFrequency: "daily",
  backupLocation: "local",
});
// Notification Settings
const [, setNotificationSettings] = useState({
  emailNotifications: true,
  pushNotifications: true,
  orderAlerts: true,
  staffAlerts: true,
  inventoryAlerts: false,
  marketingEmails: false,
});
const [restaurant, setRestaurant] = useState(null);
useState(false);
const [orders, setOrders] = useState([]);
const orderDataRestaurantRef = useRef(restaurantId);
const [ordersLoading, setOrdersLoading] = useState(true);
const [ordersRefreshing, setOrdersRefreshing] = useState(false);
const [ordersError, setOrdersError] = useState("");
const [foods, setFoods] = useState([]);
const menuLoadedFromApiRef = useRef(false);
const [menuCategories, setMenuCategories] = useState([]);
const [newCategoryName, setNewCategoryName] = useState("");
const [editingCategory, setEditingCategory] = useState("");
const [editedCategoryName, setEditedCategoryName] = useState("");
const [categorySaving, setCategorySaving] = useState(false);
const [categoryError, setCategoryError] = useState("");
const [teamMembers, setTeamMembers] = useState([]);
const [attendanceRecords, setAttendanceRecords] = useState([]);
 
const [payrollMonth, setPayrollMonth] = useState(() => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
});
const [payrollData, setPayrollData] = useState([]);
const [payrollEntries, setPayrollEntries] = useState([]);
useState({
  employeeId: '',
  bonus: 0,
  deduction: 0,
  status: 'Pending',
});

const [showPayrollDetails, setShowPayrollDetails] = useState(false);
const [selectedStaffPayroll, setSelectedStaffPayroll] = useState(null);
const [isPayrollCalculating, setIsPayrollCalculating] = useState(false);

 
  
const startEditStaff = (member) => {
  setEditingStaffId(member.id);
  setEditStaffData({
    name: member.name || '',
    role: member.role || '',
    dailyRate: member.dailyRate || '',
    monthlySalary: member.monthlySalary || '',
    phone: member.phone || '',
    pin: ''
  });
}; 
 const saveStaffEdit = async (id) => {
  if (!editStaffData.name || !editStaffData.name.trim()) {
    alert('Please enter staff name');
    return;
  }
  
  if (!editStaffData.role || !editStaffData.role.trim()) {
    alert('Please enter staff role');
    return;
  }
  
  if (!editStaffData.dailyRate || parseFloat(editStaffData.dailyRate) <= 0) {
    alert('Please enter a valid daily rate (ETB)');
    return;
  }
  if (editStaffData.pin && !/^\d{6,12}$/.test(String(editStaffData.pin))) {
    alert('Please enter a staff PIN with 6–12 digits.');
    return;
  }

  const dailyRateNum = parseFloat(editStaffData.dailyRate) || 0;
  const current = teamMembers.find((member) => String(member.id) === String(id));
  if (!current) {
    alert('Staff member could not be found. Refresh the staff list and try again.');
    return;
  }
  const member = {
    ...current,
    name: editStaffData.name.trim(),
    role: editStaffData.role.trim(),
    dailyRate: dailyRateNum,
    monthlySalary: dailyRateNum * 30,
    phone: editStaffData.phone || '',
    ...(editStaffData.pin ? { pin: editStaffData.pin } : {}),
  };
  try {
    const response = await dashboardFetch(`${BACKEND}/api/staff/${restaurantId}`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ member }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Staff update failed.');
    setTeamMembers((currentStaff) => currentStaff.map((item) =>
      String(item.id) === String(id) ? { ...member, ...(data.member || {}) } : item
    ));
  } catch (error) {
    console.error('Staff update failed:', error);
    alert(error.message || 'Could not update staff member.');
    return;
  }
  
  setEditingStaffId(null);
  setEditStaffData({ 
    name: '', 
    role: '', 
    dailyRate: '', 
    monthlySalary: '', 
    phone: '', 
    pin: '' 
  });
  
  addNotification('system', `✅ Staff member "${editStaffData.name}" updated`);
  setTimeout(() => calculatePayroll(), 500);
};
 


 
  
 const calculatePayroll = useCallback(() => {
  try {
    console.log('📊 Calculating payroll based ONLY on PRESENT days...');
    setIsPayrollCalculating(true);

    // ===== 1. GET STAFF =====
    const staff = teamMembers;
    if (!Array.isArray(staff) || staff.length === 0) {
      setPayrollData([]);
      setIsPayrollCalculating(false);
      return;
    }

    // ===== 2. GET ATTENDANCE FROM *BOTH* FORMATS =====
    const [year, month] = payrollMonth.split('-').map(Number);
    

    const allAttendance = attendanceRecords;
    console.log('📋 Attendance records loaded from API:', allAttendance.length);

    // ===== 3. WORKING DAYS = 30 (restaurant standard) =====
    const workingDays = 30;
    console.log(`📅 Working days: ${workingDays}`);

    // ===== 4. CALCULATE FOR EACH STAFF =====
    const results = staff.map(member => {
      // Match by EITHER id OR name (attendance may store either)
      const staffAttendance = allAttendance.filter(record => {
        const matchesId = String(record.staff_id || record.staffId) === String(member.id);
        const matchesName = (record.staff_name || record.staffName) === member.name;
        if (!matchesId && !matchesName) return false;
        const status = String(record.status || "Present").toLowerCase();
        if (record.voided || record.checkedIn === false || record.checked_in === false ||
            ["absent", "pending", "invalid", "cancelled", "voided"].includes(status)) return false;

        // Filter to this month
        const ts = record.timestamp;
        const dateStr = typeof ts === 'string'
          ? ts.split('T')[0]
          : new Date(ts).toISOString().split('T')[0];
        const [ry, rm] = dateStr.split('-').map(Number);
        return ry === year && rm === month;
      });

      // ===== COUNT UNIQUE DAYS PRESENT =====
      const uniqueDays = new Set();
      staffAttendance.forEach(record => {
        const dateStr = record.date
          || new Date(record.timestamp).toISOString().split('T')[0];
        if (dateStr) uniqueDays.add(dateStr);
      });
      const daysPresent = uniqueDays.size;

      const dailyRate = member.dailyRate || 0;
      const finalPay = daysPresent * dailyRate;
      const payrollEntry = payrollEntries.find((entry) =>
        String(entry.employeeId) === String(member.id) && entry.month === payrollMonth
      );
      const bonus = Number(payrollEntry?.bonus || 0);
      const deduction = Number(payrollEntry?.deduction || 0);
      const attendancePercentage = workingDays > 0
        ? (daysPresent / workingDays) * 100
        : 0;

      console.log(`👤 ${member.name}: ${daysPresent} days × ETB ${dailyRate} = ETB ${finalPay}`);

      return {
        id: member.id,
        name: member.name,
        role: member.role,
        dailyRate,
        monthlySalary: member.monthlySalary || (dailyRate * workingDays),
        workingDays,
        daysPresent,
        daysAbsent: workingDays - daysPresent,
        basicPay: finalPay,
        bonus,
        deduction,
        finalPay: finalPay + bonus - deduction,
        attendancePercentage,
        attendance: staffAttendance,
        status: payrollEntry?.status || 'Pending',
        paymentDate: payrollEntry?.paymentDate || null,
        phone: member.phone || '',
      };
    });

    // ===== 5. SAVE =====
    setPayrollData(results);

    console.log('✅ Payroll calculated! Pay = Present Days × Daily Rate');
    console.log('📊 Total payroll:', results.reduce((sum, p) => sum + p.finalPay, 0));

    addNotification('system', `✅ Payroll calculated for ${results.length} staff`);

  } catch (error) {
    console.error('❌ Payroll error:', error);
    alert('Error calculating payroll.');
  } finally {
    setIsPayrollCalculating(false);
  }
}, [payrollMonth, teamMembers, attendanceRecords, payrollEntries]);
useEffect(() => {
  calculatePayroll();
}, [calculatePayroll]);





const exportPayrollCSV = () => {
  if (payrollData.length === 0) {
    alert('No payroll data to export.');
    return;
  }
  
  try {
    const totalBasic = payrollData.reduce((sum, p) => sum + p.basicSalary, 0);
    const totalBonus = payrollData.reduce((sum, p) => sum + p.bonus, 0);
    const totalDeductions = payrollData.reduce((sum, p) => sum + p.deduction, 0);
    const totalFinal = payrollData.reduce((sum, p) => sum + p.finalPay, 0);
    
    let csv = 'Employee,Position,Basic Salary (ETB),Days Present,Days Absent,Bonus (ETB),Deductions (ETB),Final Pay (ETB),Status,Payment Date\n';
    
    payrollData.forEach(p => {
      csv += `${p.name},${p.position},${p.basicSalary.toFixed(2)},${p.daysPresent},${p.daysAbsent},${p.bonus.toFixed(2)},${p.deduction.toFixed(2)},${p.finalPay.toFixed(2)},${p.status},${p.paymentDate || 'N/A'}\n`;
    });
    
    csv += `\nTOTAL,,${totalBasic.toFixed(2)},,,,,${totalBonus.toFixed(2)},${totalDeductions.toFixed(2)},${totalFinal.toFixed(2)},,\n`;
    
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `payroll-${payrollMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    addNotification('system', `✅ Payroll exported for ${payrollMonth}`);
  } catch (error) {
    console.error('Export error:', error);
    alert('Failed to export payroll.');
  }
};



const [inventory, setInventory] = useState([]);
const [tables, setTables] = useState([]);
const [tablesLoadError, setTablesLoadError] = useState("");
const [tablesReloadCount, setTablesReloadCount] = useState(0);
const tablesLoadVersionRef = useRef(0);
const [kitchenOrders, setKitchenOrders] = useState([]);
useState([]);
const [campaigns, setCampaigns] = useState([]);
useState({});
const [, setActiveCalls] = useState([]);
useState([]);
useState([]);
useState({});
useEffect(() => {
  if (!restaurantId) return undefined;

  const loadVersion = ++tablesLoadVersionRef.current;
  let active = true;
  (async () => {
    try {
      const response = await dashboardFetch(`${API}/api/tables/${restaurantId}`, {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) {
        throw new Error(data.message || "Tables could not be loaded.");
      }
      if (!active || loadVersion !== tablesLoadVersionRef.current) return;
      setTables(data);
      localStorage.setItem(`tables-${restaurantId}`, JSON.stringify(data));
      setTablesLoadError("");
    } catch (error) {
      if (active && loadVersion === tablesLoadVersionRef.current) {
        console.error("Tables fetch failed:", error);
        setTablesLoadError(error.message || "Tables could not be loaded.");
      }
    }
  })();

  return () => {
    active = false;
  };
}, [restaurantId, tablesReloadCount, API, dashboardFetch]);
const [shiftSettings, setShiftSettings] = useState({ morning: { start: "08:00", end: "16:00" }, night: { start: "16:00", end: "00:00" } });
const [isEditingShifts, setIsEditingShifts] = useState(false);
const [editShiftData, setEditShiftData] = useState({ morningStart: "08:00", morningEnd: "16:00", nightStart: "16:00", nightEnd: "00:00" });
 
useState({});
useState("");
useState(false);
useState({ defaultCapacity: 4, autoClearTime: 10, sections: [], showQRCode: true });
  
const [msgList, setMsgList] = useState([]);
const [msgRestaurantId, setMsgRestaurantId] = useState(restaurantId);
const [msgLoading, setMsgLoading] = useState(false);
const [msgError, setMsgError] = useState(null);
const [reviewActionLoading, setReviewActionLoading] = useState(false);
const reviewsRefreshRef = useRef(null);
const reviewsRequestIdRef = useRef(0);
const reviewsAttemptedRestaurantRef = useRef(null);
const currentReviews = msgRestaurantId === restaurantId ? msgList : [];
const currentReviewSummary = summarizeReviews(currentReviews);

// =========================================================================
// ATTENDANCE QR & PHOTO STATES
// =========================================================================




useState(null);
useState(null);
useState(null);

const [showAttendancePhoto, setShowAttendancePhoto] = useState(false);
const [selectedAttendancePhoto, setSelectedAttendancePhoto] = useState(null);


   // ===== BUSINESS FINANCIAL SETTINGS =====
const [businessSettings, setBusinessSettings] = useState({
  profitMargin: 35,
  taxRate: 8,
  expenseRate: 55,
  refundRate: 2
});
  const [stats, setStats] = useState({
    todayRevenue: 0,
    todayOrders: 0,
    completedOrders: 0,
    customers: 0,
    averageRating: 0,
    busyTables: 0,
    pendingOrders: 0,
    weekRevenue: 0,
    monthRevenue: 0,
    confirmedPaymentAmount: 0,
    confirmedPaymentCount: 0,
    pendingPaymentAmount: 0,
    pendingPaymentCount: 0,
    commissionAmount: 0,
    totalOrders: 0,
    mostOrdered: [],
    busyHour: "No orders yet",
    dailyRevenue: [],
    hourlyOrders: [],
    uniqueCustomers: 0,
    feedbackCount: 0,
    qrScans: 0,
    itemsSold: 0,
    growth: 0,
    avgOrderValue: 0,
    conversionRate: 0,
    customerRetention: 0,
    performanceScore: 0,
    peakHour: 0,
    revenueByDay: [],
    profit: 0,
    expenses: 0,
    tax: 0,
    refunds: 0,
    kitchenBusy: 0,
    waitingTime: "0 min",
    deliveryDrivers: 0,
    salesByCategory: [
      { name: 'Mains', value: 0 },
      { name: 'Starters', value: 0 },
      { name: 'Drinks', value: 0 },
      { name: 'Desserts', value: 0 },
    ],
  });
const styles = {
    appContainer: {
      minHeight: "100vh",
      width: "100vw",
      position: "relative",
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      backgroundColor: isDarkMode ? '#2A211D' : '#FBFAF8',
      color: isDarkMode ? '#F8FAFC' : ink,
      display: "flex",
      overflow: "hidden",
      transition: "all 0.3s ease",
    },
    sidebar: {
  position: "fixed",
  left: 0,
  top: 0,
  width: isSidebarOpen ? (isMobile ? "85vw" : "240px") : "0px",
  maxWidth: isMobile ? "320px" : "240px",
  height: "100vh",
  background: isDarkMode ? '#211A17' : '#FFFFFF',
  borderRight: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E8DFD8',
  padding: isSidebarOpen ? "20px 12px" : "0px",
  display: "flex",
  flexDirection: "column",
  zIndex: isMobile ? 9999 : 3,
  overflow: "auto",
  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
  opacity: isSidebarOpen ? 1 : 0,
  boxShadow: isMobile && isSidebarOpen ? "4px 0 24px rgba(0,0,0,0.5)" : "none",
},
    logo: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      padding: "0 10px 16px 10px",
      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      marginBottom: "20px",
    },
    logoMark: {
      width: "36px",
      height: "36px",
      borderRadius: "10px",
      background: `linear-gradient(135deg, #9A6A45, #5C3927)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 4px 20px rgba(37,99,235,0.4)",
    },
    logoText: {
      fontFamily: "'Inter', sans-serif",
      fontSize: "18px",
      fontWeight: 700,
      color: isDarkMode ? '#FBFAF8' : '#211A17',
      letterSpacing: "-0.3px",
    },
    nav: {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      gap: "4px",
      overflowY: "auto",
    },
    navItem: {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      padding: "10px 12px",
      borderRadius: "8px",
      color: isDarkMode ? '#CDBFB6' : '#796B63',
      cursor: "pointer",
      transition: "all 0.2s",
      fontSize: "13px",
      fontWeight: 500,
      position: "relative",
    },
    navItemActive: {
      background: isDarkMode ? 'rgba(154,106,69,0.22)' : '#F5EBE4',
      color: isDarkMode ? '#FFF7F0' : '#7A5035',
      fontWeight: 600,
    },
    navActiveBar: {
      position: "absolute",
      left: "-12px",
      top: "6px",
      bottom: "6px",
      width: "3px",
      borderRadius: "4px",
      background: `linear-gradient(180deg, ${gold}, ${blueDark})`,
    },
    navIcon: { fontSize: "16px", width: "20px", textAlign: "center" },
    sidebarFooter: {
      borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E8DFD8',
      paddingTop: "12px",
      marginTop: "8px",
    },
    logoutBtnSidebar: {
      width: "100%",
      padding: "8px",
      borderRadius: "8px",
      border: "none",
      background: isDarkMode ? 'rgba(163,61,50,0.18)' : '#FFF1EF',
      color: isDarkMode ? '#F0A49A' : '#A33D32',
      fontWeight: 600,
      cursor: "pointer",
      fontSize: "13px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "6px",
    },
     mainContent: {
  marginLeft: (isSidebarOpen && !isMobile) ? "240px" : "0px",
  padding: isMobile ? "16px" : "24px 32px 32px",
  width: (isSidebarOpen && !isMobile) ? "calc(100vw - 240px)" : "100vw",
  minHeight: "100vh",
  position: "relative",
  zIndex: 2,
  overflowY: "auto",
  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
},
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "24px",
      paddingBottom: "16px",
      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E8DFD8',
    },
    headerTitle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: "20px",
      fontWeight: 600,
      color: isDarkMode ? '#FBFAF8' : ink,
      margin: 0,
    },
    headerId: {
      fontSize: "14px",
      color: isDarkMode ? '#94A3B8' : '#94A3B8',
      fontWeight: 400,
    },
    toolbarRight: {
      display: "flex",
      alignItems: "center",
      gap: "8px",
    },
    toolbarBtn: {
      padding: "6px 10px",
      borderRadius: "6px",
      border: "none",
      background: "transparent",
      cursor: "pointer",
      fontSize: "14px",
      transition: "all 0.2s",
      color: isDarkMode ? '#94A3B8' : '#64748B',
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    // ===== SETTINGS STYLES =====





































twoFactorInfo: {
  padding: "12px 16px",
  borderRadius: "8px",
  border: "1px solid",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  marginTop: "12px",
  fontSize: "13px",
},




























// ===== SETTINGS STYLES =====
settingsContainer: {
  padding: "20px",
  maxWidth: "900px",
  margin: "0 auto",
  width: "100%",
},
settingsHeader: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "24px",
  flexWrap: "wrap",
  gap: "12px",
},
settingsTitle: {
  fontSize: "24px",
  fontWeight: 700,
  margin: 0,
  display: "flex",
  alignItems: "center",
  gap: "8px",
},
settingsActions: {
  display: "flex",
  gap: "8px",
},
logoutSettingsBtn: {
  padding: "8px 20px",
  borderRadius: "8px",
  border: "none",
  background: "linear-gradient(135deg, #EF4444, #DC2626)",
  color: "#FFF",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
settingsTabs: {
  display: "flex",
  gap: "4px",
  marginBottom: "24px",
  flexWrap: "wrap",
  borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
  paddingBottom: "12px",
},
settingsTab: {
  padding: "8px 18px",
  borderRadius: "8px",
  border: "none",
  background: "transparent",
  fontWeight: 500,
  cursor: "pointer",
  fontSize: "14px",
  transition: "all 0.2s ease",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
settingsTabActive: {
  fontWeight: 600,
},
settingsContent: {
  animation: "fadeIn 0.3s ease",
},
settingSection: {
  background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
  borderRadius: "12px",
  padding: "20px",
  marginBottom: "20px",
  border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
},
sectionTitle: {
  fontSize: "16px",
  fontWeight: 600,
  margin: "0 0 4px 0",
  display: "flex",
  alignItems: "center",
  gap: "8px",
},
sectionDesc: {
  fontSize: "13px",
  margin: "0 0 16px 0",
},




profileForm: {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "12px",
},
formGroup: {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
},
formLabel: {
  fontSize: "12px",
  fontWeight: 600,
},
formInput: {
  padding: "10px 14px",
  borderRadius: "8px",
  border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
  fontSize: "14px",
  outline: "none",
},
formSelect: {
  padding: "10px 14px",
  borderRadius: "8px",
  border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
  fontSize: "14px",
  outline: "none",
  cursor: "pointer",
},
passwordInputWrapper: {
  position: "relative",
},
passwordToggle: {
  position: "absolute",
  right: "10px",
  top: "50%",
  transform: "translateY(-50%)",
  background: "transparent",
  border: "none",
  cursor: "pointer",
  color: isDarkMode ? '#94A3B8' : '#64748B',
},
strengthContainer: {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  marginTop: "6px",
},
strengthBar: {
  flex: 1,
  height: "4px",
  background: isDarkMode ? '#334155' : '#E2E8F0',
  borderRadius: "2px",
  overflow: "hidden",
},
strengthFill: {
  height: "100%",
  borderRadius: "2px",
  transition: "width 0.3s ease",
},
strengthText: {
  fontSize: "11px",
  fontWeight: 600,
  minWidth: "40px",
},
pinStrengthContainer: {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  marginTop: "6px",
},
pinStrengthBar: {
  flex: 1,
  height: "4px",
  background: isDarkMode ? '#334155' : '#E2E8F0',
  borderRadius: "2px",
  overflow: "hidden",
},
pinStrengthFill: {
  height: "100%",
  borderRadius: "2px",
  transition: "width 0.3s ease",
},
pinStrengthText: {
  fontSize: "11px",
  fontWeight: 600,
  minWidth: "40px",
},
securityForm: {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  maxWidth: "450px",
},
errorMessage: {
  padding: "8px 12px",
  borderRadius: "6px",
  background: isDarkMode ? 'rgba(239,68,68,0.15)' : '#FEE2E2',
  color: '#EF4444',
  fontSize: "13px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
profilePhotoSection: {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  marginBottom: "20px",
},
profilePhotoWrapper: {
  position: "relative",
  display: "inline-block",
},
profilePhotoLarge: {
  width: "120px",
  height: "120px",
  borderRadius: "50%",
  objectFit: "cover",
  border: `4px solid ${gold}`,
  boxShadow: `0 0 30px rgba(212, 175, 122, 0.2)`,
  transition: "all 0.3s ease",
  backgroundColor: '#F5F1EA',
},
photoUploadBtn: {
  position: "absolute",
  bottom: "4px",
  right: "4px",
  width: "36px",
  height: "36px",
  borderRadius: "50%",
  background: `linear-gradient(135deg, ${blue}, ${purple})`,
  border: `3px solid ${isDarkMode ? '#1E293B' : '#FFFFFF'}`,
  color: "#FFF",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "16px",
  transition: "all 0.2s ease",
  boxShadow: "0 4px 12px rgba(37,99,235,0.3)",
  '&:hover': {
    transform: "scale(1.1)",
  },
},
successMessage: {
  padding: "8px 12px",
  borderRadius: "6px",
  background: isDarkMode ? 'rgba(16,185,129,0.15)' : '#D1FAE5',
  color: '#10B981',
  fontSize: "13px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
saveBtn: {
  padding: "10px 24px",
  borderRadius: "8px",
  border: "none",
  background: "linear-gradient(135deg, #D4AF7A, #FF7A18)",
  color: "#191410",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  alignSelf: "flex-start",
},
// ===== BACKUP STYLES =====
backupHistoryList: {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  maxHeight: '300px',
  overflowY: 'auto',
},
backupHistoryItem: {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 14px',
  borderBottom: '1px solid',
  flexWrap: 'wrap',
  gap: '8px',
  borderRadius: '6px',
  background: isDarkMode ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
},
backupHistoryActions: {
  display: 'flex',
  gap: '6px',
},
restoreBtn: {
  padding: '4px 12px',
  borderRadius: '6px',
  border: 'none',
  background: 'rgba(16,185,129,0.15)',
  color: '#10B981',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  transition: 'all 0.2s ease',
},
deleteBackupBtn: {
  padding: '4px 8px',
  borderRadius: '6px',
  border: 'none',
  background: 'rgba(239,68,68,0.15)',
  color: '#EF4444',
  fontSize: '12px',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  transition: 'all 0.2s ease',
},
importBtn: {
  padding: "8px 20px",
  borderRadius: "8px",
  border: "1px solid #8B5CF6",
  background: "transparent",
  color: "#8B5CF6",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "13px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
dangerBtn: {
  padding: "10px 24px",
  borderRadius: "8px",
  border: "none",
  background: "#EF4444",
  color: "#FFF",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  transition: "all 0.2s ease",
  boxShadow: "0 4px 16px rgba(239,68,68,0.3)",
  '&:hover': {
    transform: 'scale(1.02)',
    boxShadow: '0 4px 24px rgba(239,68,68,0.4)',
  },
},
toggleSection: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "12px",
},
toggleBtn: {
  padding: "8px 20px",
  borderRadius: "8px",
  border: "none",
  color: "#FFF",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "13px",
},
loginHistoryList: {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
},
loginHistoryItem: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "10px 14px",
  borderBottom: "1px solid",
  flexWrap: "wrap",
  gap: "8px",
},
loginHistoryLeft: {
  display: "flex",
  gap: "12px",
  fontSize: "13px",
  flexWrap: "wrap",
},
loginHistoryRight: {
  display: "flex",
  gap: "12px",
  fontSize: "13px",
  flexWrap: "wrap",
  alignItems: "center",
},
loginStatus: {
  padding: "2px 10px",
  borderRadius: "12px",
  fontSize: "11px",
  fontWeight: 600,
},
activeDevicesList: {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
},
activeDeviceItem: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "10px 14px",
  borderBottom: "1px solid",
  flexWrap: "wrap",
  gap: "8px",
},
activeDeviceLeft: {
  display: "flex",
  alignItems: "center",
  gap: "12px",
},
currentDeviceBadge: {
  padding: "4px 12px",
  borderRadius: "12px",
  background: "rgba(16,185,129,0.15)",
  color: "#10B981",
  fontSize: "11px",
  fontWeight: 600,
},
notificationList: {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
},

switch: {
  position: "relative",
  display: "inline-block",
  width: "48px",
  height: "26px",
  flexShrink: 0,
},
switchSlider: {
  position: "absolute",
  cursor: "pointer",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: isDarkMode ? '#334155' : '#CBD5E1',
  transition: "0.3s",
  borderRadius: "26px",
  '&:before': {
    position: "absolute",
    content: '""',
    height: "20px",
    width: "20px",
    left: "3px",
    bottom: "3px",
    background: "#FFFFFF",
    transition: "0.3s",
    borderRadius: "50%",
  },
},
restaurantSettingsForm: {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "12px",
  marginBottom: "16px",
},
toggleList: {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
},
toggleItem: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "10px 14px",
  borderBottom: "1px solid",
  flexWrap: "wrap",
  gap: "8px",
},
staffPermissionsList: {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
},
staffPermissionItem: {
  padding: "14px 16px",
  borderRadius: "8px",
  border: "1px solid",
},
staffPermissionHeader: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "8px",
  flexWrap: "wrap",
  gap: "4px",
},
staffPermissionCount: {
  fontSize: "11px",
  color: isDarkMode ? '#94A3B8' : '#64748B',
},
staffPermissionTags: {
  display: "flex",
  gap: "6px",
  flexWrap: "wrap",
},
permissionTag: {
  padding: "2px 10px",
  borderRadius: "12px",
  background: isDarkMode ? 'rgba(212,175,122,0.15)' : 'rgba(212,175,122,0.1)',
  color: "#D4AF7A",
  fontSize: "11px",
  fontWeight: 500,
},
backupOptions: {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  marginBottom: "16px",
},
backupOption: {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "10px 14px",
  borderBottom: "1px solid",
  flexWrap: "wrap",
  gap: "8px",
},
backupFrequencySection: {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "12px",
  paddingTop: "12px",
  borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
},
backupActions: {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
},
exportBtn: {
  padding: "8px 20px",
  borderRadius: "8px",
  border: "1px solid #3B82F6",
  background: "transparent",
  color: "#3B82F6",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "13px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
backupNowBtn: {
  padding: "8px 20px",
  borderRadius: "8px",
  border: "none",
  background: "linear-gradient(135deg, #D4AF7A, #FF7A18)",
  color: "#191410",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: "13px",
  display: "flex",
  alignItems: "center",
  gap: "6px",
},
    card: {
      background: isDarkMode ? '#1E293B' : '#FFFFFF',
      borderRadius: "12px",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      padding: "20px 24px",
      boxShadow: isDarkMode ? '0 1px 2px rgba(0,0,0,0.2)' : '0 1px 2px rgba(0,0,0,0.03)',
      marginBottom: "20px",
    },
    cardTitle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: "16px",
      fontWeight: 600,
      color: isDarkMode ? '#F8FAFC' : ink,
      margin: "0 0 16px 0",
    },
    statCard: {
      background: isDarkMode ? '#1E293B' : '#FFFFFF',
      borderRadius: "12px",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      padding: "16px 20px",
      boxShadow: isDarkMode ? '0 1px 2px rgba(0,0,0,0.2)' : '0 1px 2px rgba(0,0,0,0.03)',
      cursor: "pointer",
      transition: "all 0.2s ease",
    },
    statValue: {
      fontSize: "28px",
      fontWeight: 700,
      margin: "4px 0 0",
    },
    statLabel: {
      fontSize: "13px",
      color: isDarkMode ? '#94A3B8' : '#64748B',
    },
    statIcon: {
      fontSize: "28px",
    },
    tableWrapper: { overflowX: "auto", marginTop: "4px" },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "12px",
      color: isDarkMode ? '#F8FAFC' : ink,
    },
    th: {
      textAlign: "left",
      padding: "8px 12px",
      color: isDarkMode ? '#94A3B8' : '#64748B',
      fontWeight: 600,
      fontSize: "10px",
      textTransform: "uppercase",
      letterSpacing: "0.5px",
      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '2px solid #E2E8F0',
    },
    td: { padding: "8px 12px", color: isDarkMode ? '#F8FAFC' : ink },
    tr: { borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #F1F5F9' },
    statusBadge: {
      padding: "2px 10px",
      borderRadius: "20px",
      fontSize: "10px",
      fontWeight: 600,
      display: "inline-block",
    },
    statusPending: { background: isDarkMode ? 'rgba(249,115,22,0.2)' : '#FEF3C7', color: '#F97316' },
    statusCompleted: { background: isDarkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5', color: '#10B981' },
    statusPreparing: { background: isDarkMode ? 'rgba(37,99,235,0.2)' : '#DBEAFE', color: '#2563EB' },
    statusCancelled: { background: isDarkMode ? 'rgba(239,68,68,0.2)' : '#FEE2E2', color: '#EF4444' },
    modalOverlay: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      zIndex: 9999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backdropFilter: "blur(4px)",
      animation: "fadeIn 0.2s ease",
    },
    modal: {
      backgroundColor: isDarkMode ? '#1E293B' : "#FFFFFF",
      borderRadius: "16px",
      maxWidth: "480px",
      width: "100%",
      maxHeight: "90vh",
      overflow: "hidden",
      boxShadow: "0 24px 80px rgba(0,0,0,0.2)",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      padding: "24px",
    },
    modalHeader: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "16px",
    },
    headerLeft: {
  display: "flex",
  alignItems: "center",
  gap: "12px",
},
    modalTitle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: "18px",
      fontWeight: 700,
      color: isDarkMode ? '#F8FAFC' : ink,
      margin: 0,
    },
    modalClose: {
      background: "none",
      border: "none",
      fontSize: "20px",
      cursor: "pointer",
      color: isDarkMode ? '#94A3B8' : '#64748B',
      padding: "4px",
    },
    modalInput: {
      width: "100%",
      padding: "10px 14px",
      borderRadius: "8px",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
      background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F8FAFC",
      color: isDarkMode ? '#F8FAFC' : ink,
      fontSize: "14px",
      outline: "none",
      fontFamily: "'Inter', sans-serif",
      marginBottom: "10px",
    },
    

    modalActions: {
      display: "flex",
      gap: "8px",
      justifyContent: "flex-end",
      marginTop: "12px",
    },
    modalBtn: {
      padding: "10px 20px",
      borderRadius: "8px",
      border: "none",
      fontWeight: 600,
      cursor: "pointer",
      fontSize: "14px",
      transition: "all 0.2s",
    },
    modalBtnPrimary: {
      background: `linear-gradient(135deg, ${blue}, ${blueDark})`,
      color: "#FFFFFF",
    },
    modalBtnSecondary: {
      background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F1F5F9",
      color: isDarkMode ? '#94A3B8' : '#64748B',
    },
    commandPaletteOverlay: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      zIndex: 9999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backdropFilter: "blur(4px)",
    },
    commandPalette: {
      backgroundColor: isDarkMode ? '#1E293B' : "#FFFFFF",
      borderRadius: "16px",
      maxWidth: "560px",
      width: "100%",
      maxHeight: "80vh",
      overflow: "hidden",
      boxShadow: "0 24px 80px rgba(0,0,0,0.2)",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
    },
    commandInput: {
      width: "100%",
      padding: "16px 20px 16px 44px",
      border: "none",
      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      background: "transparent",
      color: isDarkMode ? '#F8FAFC' : ink,
      fontSize: "15px",
      outline: "none",
      fontFamily: "'Inter', sans-serif",
    },
    commandList: {
      padding: "8px",
      maxHeight: "300px",
      overflowY: "auto",
    },
    commandItem: {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      padding: "10px 14px",
      borderRadius: "8px",
      cursor: "pointer",
      transition: "background 0.2s",
      color: isDarkMode ? '#F8FAFC' : ink,
      fontSize: "14px",
    },
    commandShortcut: {
      marginLeft: "auto",
      fontSize: "11px",
      color: "#94A3B8",
      padding: "2px 8px",
      borderRadius: "4px",
      background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F1F5F9",
    },
    notificationWrapper: { position: "relative", zIndex: 9999 },
    notificationBadge: {
      position: "absolute",
      top: "-2px",
      right: "-2px",
      background: "#DC2626",
      color: "#FFFFFF",
      fontSize: "8px",
      fontWeight: 700,
      padding: "2px 6px",
      borderRadius: "50%",
    },
    notificationDropdown: {
      position: "absolute",
      top: "calc(100% + 6px)",
      right: 0,
      background: isDarkMode ? '#1E293B' : "#FFFFFF",
      borderRadius: "12px",
      border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
      boxShadow: "0 16px 60px rgba(0,0,0,0.12)",
      width: "360px",
      maxHeight: "400px",
      overflowY: "auto",
      zIndex: 9999,
      padding: "6px 0",
    },
    notificationItem: {
      display: "flex",
      gap: "10px",
      padding: "10px 16px",
      alignItems: "flex-start",
      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #F1F5F9',
      cursor: "pointer",
      transition: "background 0.2s",
    },
    notificationUnread: { background: isDarkMode ? 'rgba(37,99,235,0.08)' : "#EFF4FF" },
    notificationIcon: {
      width: "32px",
      height: "32px",
      borderRadius: "8px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "14px",
      flexShrink: 0,
    },
    notificationContent: { flex: 1 },
    notificationMessage: { fontSize: "13px", color: isDarkMode ? '#F8FAFC' : "#0F172A", margin: 0, fontWeight: 500 },
    notificationTime: { fontSize: "11px", color: isDarkMode ? '#64748B' : "#94A3B8", marginTop: "2px" },
    notificationEmpty: { padding: "20px", textAlign: "center", color: isDarkMode ? '#64748B' : "#94A3B8", fontSize: "13px" },
    notificationClear: {
      padding: "8px 16px",
      textAlign: "center",
      fontSize: "12px",
      color: blue,
      cursor: "pointer",
      borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #F1F5F9',
      fontWeight: 600,
    },
    profileBtn: {
      padding: "6px",
      borderRadius: "50%",
      border: "none",
      background: `linear-gradient(135deg, ${blue}, ${orange})`,
      cursor: "pointer",
      width: "34px",
      height: "34px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 4px 12px rgba(37,99,235,0.3)",
    },
    profileAvatar: { fontSize: "16px", color: "#FFFFFF" },
  };
  

  const navItems = [
  { key: "Dashboard", icon: "bi-grid-1x2-fill", label: t('dashboard') },
  { key: "Orders", icon: "bi-receipt", label: t('orders') },
  ...(!isAdmin ? [{ key: "Payment Verification", icon: "bi-cash-coin", label: "Payment Verification" }] : []),
  { key: "Menu Management", icon: "bi-menu-app", label: t('menu_management') },

  { key: "Kitchen", icon: "bi-egg-fried", label: t('kitchen') },
  { key: "Tables", icon: "bi-grid-3x3-gap-fill", label: t('tables') },
  { key: "Staff & Payroll", icon: "bi-people-fill", label: t('staff') },
  { key: "Customers", icon: "bi-people", label: t('customers') },
  { key: "Marketing", icon: "bi-megaphone", label: t('marketing') },
  { key: "Analytics", icon: "bi-graph-up-arrow", label: t('analytics') },
  { key: "Inventory", icon: "bi-box-seam", label: t('inventory') },
  { key: "Finance", icon: "bi-wallet2", label: t('finance') },
  { key: "Customer Feedback", icon: "bi-star", label: t('customer_feedback') },
  { key: "QR Management", icon: "bi-qr-code", label: t('qr_management') },
  { key: "Attendance", icon: "bi-clock-history", label: t('attendance') },
  { key: "Shift Settings", icon: "bi-clock-fill", label: t('shift_settings') },
  { key: "Payroll", icon: "bi-wallet2", label: t('payroll') },
    { key: "WaiterReports", icon: "bi-bell", label: t('waiter_reports') },
   
  { key: "Settings", icon: "bi-gear-fill", label: t('settings') },
];
 // ===== RESET REQUESTS STATE =====
const [resetRequests, setResetRequests] = useState([]);
const [resetRequestsLoading, setResetRequestsLoading] = useState(isAdmin);

// ===== BACKUP STATE =====
useState([]);
useState(false);
useState('');

// ===== RATING MODAL STATE =====
const [ratingModalRating, setRatingModalRating] = useState(5);
const [ratingModalText, setRatingModalText] = useState('');
const [ratingModalSubmitting, setRatingModalSubmitting] = useState(false);
const [showRatingModal, setShowRatingModal] = useState(false);

// ===== RECOMMENDATION MODAL STATE =====
const [recommendationRating, setRecommendationRating] = useState(5);
const [recommendationText, setRecommendationText] = useState('');
const [recommendationSubmitting, setRecommendationSubmitting] = useState(false);
const [showRecommendationModal, setShowRecommendationModal] = useState(false);

  const [showAddStaff, setShowAddStaff] = useState(false);
  const [newStaff, setNewStaff] = useState({ name: "", role: "", phone: "", hourlyRate: "", monthlySalary: "", pin: "" });
  
  const [showAddFood, setShowAddFood] = useState(false);
  const [food, setFood] = useState({ name: "", price: "", description: "", category: "", image: "", modifiers: [], recommended: false });
  useState(null);
  const [, setFormError] = useState("");
  const [, setSavedToast] = useState(false);
  useState(false);
  
  const [filterStatus, setFilterStatus] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [newInventory, setNewInventory] = useState({ name: "", quantity: "", unit: "kg", threshold: "" });
  
  const [showAddTable, setShowAddTable] = useState(false);
  const [newTable, setNewTable] = useState({ name: "", table_number: "", capacity: 4 });
  
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedQR, setSelectedQR] = useState(null);
  const [showEntranceQR, setShowEntranceQR] = useState(false);
  const [entranceQRData, setEntranceQRData] = useState(null);
  const [showKitchenQR, setShowKitchenQR] = useState(false);
  
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [newCampaign, setNewCampaign] = useState({ name: "", description: "", discount: "", startDate: "", endDate: "" });
  
  
  useState("");

  
  const handleNavigation = (key) => {
    console.log('Navigating to:', key);
    setActiveView(key);
    if (isMobile) {
      setIsSidebarOpen(false);
    }
  };

  const toggleSidebar = () => {
    console.log('Toggling sidebar, current state:', isSidebarOpen);
    setIsSidebarOpen(!isSidebarOpen);
  };

   const toggleDarkMode = () => {
  const newValue = !isDarkMode;
  setIsDarkMode(newValue);
  localStorage.setItem('menuNova_darkMode', String(newValue));
};
   const toggleLanguage = () => {
  const newLang = language === 'en' ? 'am' : 'en';
  setLanguage(newLang);
  localStorage.setItem('language', newLang);
};
  
  

  
 
 
const splitTextIntoLines = (text, maxLength = 35) => {
  if (!text) return [];
  if (text.length <= maxLength) return [text];
  
  const words = text.split(' ');
  const lines = [];
  let currentLine = '';
  
  for (const word of words) {
    if ((currentLine + ' ' + word).length > maxLength) {
      lines.push(currentLine.trim());
      currentLine = word;
    } else {
      currentLine += (currentLine ? ' ' : '') + word;
    }
  }
  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }
  return lines;
};
 const computeStats = (orders, feedback, tablesData) => {
  const feedbackList = Array.isArray(feedback) ? feedback : msgList;
  const orderList = Array.isArray(orders) ? orders : [];
  const analytics = buildOwnerDashboardStats(orderList);
  const reviewCount = feedbackList.length;
  const averageRating = reviewCount > 0
    ? feedbackList.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviewCount
    : 0;
  const profitMargin = (businessSettings?.profitMargin ?? 35) / 100;
  const expenseRate = (businessSettings?.expenseRate ?? 55) / 100;
  const taxRate = (businessSettings?.taxRate ?? 8) / 100;
  const refundRate = (businessSettings?.refundRate ?? 2) / 100;
  let busyTableCount = 0;
  try {
    const freshTables = tablesData || JSON.parse(localStorage.getItem(`tables-${restaurantId}`) || "[]");
    busyTableCount = Array.isArray(freshTables)
      ? freshTables.filter((table) => table.status === "Occupied").length
      : 0;
  } catch (error) {
    console.error("Could not load restaurant table summary:", error);
  }

  if (!orderList || orderList.length === 0) {
    setStats((current) => ({
      ...current,
      ...analytics,
      busyTables: busyTableCount,
      feedbackCount: reviewCount,
      averageRating,
      profit: 0,
      expenses: 0,
      tax: 0,
      refunds: 0,
    }));
    return;
  }

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0]; // "2026-09-03"
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  let todayRevenue = 0;
  let weekRevenue = 0;
  let todayOrders = 0;
  let pendingOrders = 0;
  const foodCounts = {};
  const dailyMap = {};
  const categoryCounts = { 'Mains': 0, 'Starters': 0, 'Drinks': 0, 'Desserts': 0 };
  const hourCounts = {};

  // ===== PROCESS EACH ORDER =====
  orderList.forEach((order) => {
    // ===== GET PRICE =====
    let price = 0;
    
    if (order.total !== undefined && order.total !== null) {
      price = parseFloat(order.total);
    } else if (order.totalPrice) {
      price = parseFloat(order.totalPrice);
    } else if (order.price) {
      price = parseFloat(order.price);
    } else if (order.items && order.items.length > 0) {
      price = order.items.reduce((sum, item) => {
        const itemPrice = parseFloat(item.price) || 0;
        const qty = parseInt(item.quantity ?? item.qty) || 1;
        return sum + (itemPrice * qty);
      }, 0);
    }
    
    if (isNaN(price)) price = 0;

    const orderDate = new Date(order.timestamp || order.createdAt || order.created_at || Date.now());
    const orderStr = orderDate.toISOString().split('T')[0];
    const dateKey = orderStr;
    const hourKey = orderDate.getHours();

    // ===== COUNT FOR BUSIEST HOUR =====
    hourCounts[hourKey] = (hourCounts[hourKey] || 0) + 1;

    if (orderStr === todayStr) {
      todayRevenue += price;
      todayOrders++;
    }
    
    // ===== WEEKLY REVENUE =====
    if (orderDate >= weekAgo) {
      weekRevenue += price;
    }

    // ===== PENDING ORDERS =====
    const status = normalizeOrderStatus(order.status);
    if (["pending", "accepted", "preparing"].includes(status)) {
      pendingOrders++;
    }

    // ===== COUNT FOOD ITEMS =====
    if (order.items && order.items.length > 0) {
      order.items.forEach(item => {
        const itemName = item.name || 'Unknown';
        const quantity = parseInt(item.quantity) || 1;
        foodCounts[itemName] = (foodCounts[itemName] || 0) + quantity;
      });
    }
    
    if (order.foodName && order.foodName !== 'Unknown' && order.foodName !== 'm') {
      const names = order.foodName.split(',').map(n => n.trim());
      names.forEach(name => {
        if (name && name !== 'Unknown' && name !== 'm') {
          foodCounts[name] = (foodCounts[name] || 0) + 1;
        }
      });
    }

    // ===== DAILY REVENUE FOR CHART =====
    if (orderDate >= weekAgo) {
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + price;
    }

    // ===== CATEGORY TRACKING =====
    let category = 'Mains';
    if (order.category) {
      category = order.category;
    } else if (order.items && order.items.length > 0 && order.items[0].category) {
      category = order.items[0].category;
    }
    
    const catLower = category.toLowerCase();
    const mappedCategory = catLower.includes('starter') || catLower.includes('appetizer') || catLower.includes('soup') || catLower.includes('salad')
      ? 'Starters'
      : catLower.includes('drink') || catLower.includes('beverage') || catLower.includes('juice') || catLower.includes('soda') || catLower.includes('coffee')
        ? 'Drinks'
        : catLower.includes('dessert') || catLower.includes('sweet') || catLower.includes('cake') || catLower.includes('ice cream') || catLower.includes('pudding')
          ? 'Desserts'
          : 'Mains';
    
    if (categoryCounts[mappedCategory] !== undefined) {
      categoryCounts[mappedCategory] += price;
    }
  });

  // ===== BUILD DAILY REVENUE FOR CHART =====
 const dayNames = [
  t('day_sun') || 'Sun',
  t('day_mon') || 'Mon',
  t('day_tue') || 'Tue',
  t('day_wed') || 'Wed',
  t('day_thu') || 'Thu',
  t('day_fri') || 'Fri',
  t('day_sat') || 'Sat',
];
  const dailyRevenue = [];
  
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().split('T')[0];
    const dayName = dayNames[d.getDay()];
    const revenue = dailyMap[key] || 0;
    
    dailyRevenue.push({
      day: dayName,
      revenue: revenue,
      date: key,
      fullDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    });
  }

  console.log('📊 TODAY REVENUE:', todayRevenue);
  console.log('📊 TODAY ORDERS:', todayOrders);
  console.log('📊 WEEK REVENUE:', weekRevenue);
  console.log('📊 DAILY REVENUE FOR CHART:', dailyRevenue);

  // ===== SALES BY CATEGORY =====
  const salesByCategory = Object.entries(categoryCounts).map(([name, value]) => ({ 
    name, 
    value: Math.round(value) 
  }));

  console.log('📊 SALES BY CATEGORY:', salesByCategory);

  // ===== MOST ORDERED ITEMS =====
  const sortedFoods = Object.entries(foodCounts).sort((a, b) => b[1] - a[1]);
  const mostOrdered = sortedFoods.slice(0, 5).map(([name, count]) => ({ name, count }));

  console.log('🏆 TOP SELLING ITEMS:', mostOrdered);

  // ===== BUSIEST HOUR =====
  let maxHour = "No orders yet";
  let maxCount = 0;
  Object.entries(hourCounts).forEach(([hour, count]) => {
    if (count > maxCount) {
      maxCount = count;
      const hourNum = parseInt(hour);
      const ampm = hourNum >= 12 ? 'PM' : 'AM';
      const hour12 = hourNum > 12 ? hourNum - 12 : (hourNum === 0 ? 12 : hourNum);
      maxHour = `${hour12}:00 ${ampm}`;
    }
  });

  console.log('⏰ BUSIEST HOUR:', maxHour, 'with', maxCount, 'orders');

  setStats((current) => ({
    ...current,
    todayRevenue: todayRevenue,
    todayOrders: todayOrders,
    weekRevenue: weekRevenue,
    totalOrders: orderList.length,
    pendingOrders: pendingOrders,
    mostOrdered: mostOrdered,
    dailyRevenue: dailyRevenue,
    salesByCategory: salesByCategory,
    profit: analytics.weekRevenue * profitMargin,
    expenses: analytics.weekRevenue * expenseRate,
    tax: analytics.weekRevenue * taxRate,
    refunds: analytics.weekRevenue * refundRate,
    avgOrderValue: orderList.length > 0 ? weekRevenue / orderList.length : 0,
    busyHour: maxHour,
    busyHourOrders: maxCount,
    customers: 0,
    uniqueCustomers: 0,
    growth: 0,
    itemsSold: 0,
    conversionRate: 0,
    customerRetention: 0,
    performanceScore: 0,
    peakHour: 0,
    revenueByDay: dailyRevenue,
    kitchenBusy: 0,
    waitingTime: "0 min",
    deliveryDrivers: 0,
    qrScans: 0,
    hourlyOrders: [],
    busyTables: busyTableCount,
    feedbackCount: reviewCount,
    averageRating,
    ...analytics,
  }));
};

const computeStatsRef = useRef(computeStats);
useEffect(() => {
  computeStatsRef.current = computeStats;
});

const generateRevenueReport = () => {
  console.log('📊 Generating detailed revenue report...');
  console.log('📅 Today is:', new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
  
  const ordersData = (Array.isArray(orders) ? orders : [])
    .filter((order) => getConfirmedPaymentDetails(order).confirmed);
  console.log('📦 Confirmed payments:', ordersData.length);
  
  if (ordersData.length === 0) {
    alert('No confirmed payments found to generate a revenue report.');
    setRevenueReportData([]);
    return;
  }
  
  // Get date range
  const start = new Date(reportStartDate + 'T00:00:00');
  const end = new Date(reportEndDate + 'T23:59:59');
  
  console.log('📅 Date range:', reportStartDate, 'to', reportEndDate);
  
  // Group orders by date with detailed info
  const dailyData = {};
  
  ordersData.forEach(order => {
    const paymentDetails = getConfirmedPaymentDetails(order);
    const orderDate = paymentDetails.date;
    if (!orderDate) return;
    
    const year = orderDate.getFullYear();
    const month = String(orderDate.getMonth() + 1).padStart(2, '0');
    const day = String(orderDate.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;
    
    // Create a new date using the local date components
    const localDate = new Date(year, orderDate.getMonth(), orderDate.getDate());
    const dayName = localDate.toLocaleDateString('en-US', { 
      weekday: 'long',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
    });
    
    console.log(`📅 Order date: ${dateKey}, Day: ${dayName}, Timestamp: ${order.timestamp}`);
    
    const hour = orderDate.getHours();
    const price = paymentDetails.amount;
    
    const orderDateObj = new Date(dateKey + 'T00:00:00');
    if (orderDateObj >= start && orderDateObj <= end) {
      
      if (!dailyData[dateKey]) {
        dailyData[dateKey] = {
          date: dateKey,
          day: dayName,
          revenue: 0,
          orders: 0,
          items: [],
          itemNames: [],
          hourCounts: {},
          foodCounts: {}
        };
      }
      
      dailyData[dateKey].revenue += price;
      dailyData[dateKey].orders += 1;
      
      const hourKey = `${hour}:00`;
      dailyData[dateKey].hourCounts[hourKey] = (dailyData[dateKey].hourCounts[hourKey] || 0) + 1;
      
      // ===== CAPTURE FOOD ITEMS =====
      let itemsList = [];
      
      if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
          const itemName = item.name || 'Unknown';
          const quantityValue = Number(item.quantity ?? item.qty ?? 1);
          const quantity = Number.isFinite(quantityValue) && quantityValue > 0 ? quantityValue : 1;
          dailyData[dateKey].foodCounts[itemName] = (dailyData[dateKey].foodCounts[itemName] || 0) + quantity;
          for (let i = 0; i < quantity; i++) {
            itemsList.push(itemName);
          }
        });
      } else if (order.foodName && order.foodName !== 'Unknown' && order.foodName !== 'm') {
        const names = order.foodName.split(',').map(n => n.trim());
        names.forEach(name => {
          if (name && name !== 'Unknown' && name !== 'm') {
            dailyData[dateKey].foodCounts[name] = (dailyData[dateKey].foodCounts[name] || 0) + 1;
            itemsList.push(name);
          }
        });
      }
      
      dailyData[dateKey].items = dailyData[dateKey].items || [];
      dailyData[dateKey].items.push(...itemsList);
    }
  });
  
  // Convert to array and sort by date
  const reportData = Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));
  
  // Remove duplicates by date
  const uniqueDates = new Set();
  const uniqueReportData = reportData.filter(day => {
    if (uniqueDates.has(day.date)) {
      console.log('⚠️ Duplicate date found:', day.date);
      return false;
    }
    uniqueDates.add(day.date);
    return true;
  });
  
  // Process each day
  uniqueReportData.forEach(day => {
    // Find busiest hour
    let maxHour = "No orders";
    let maxCount = 0;
    Object.entries(day.hourCounts).forEach(([hour, count]) => {
      if (count > maxCount) {
        maxCount = count;
        const hourNum = parseInt(hour);
        const ampm = hourNum >= 12 ? 'PM' : 'AM';
        const hour12 = hourNum > 12 ? hourNum - 12 : (hourNum === 0 ? 12 : hourNum);
        maxHour = `${hour12}:00 ${ampm}`;
      }
    });
    day.busiestHour = maxHour;
    day.busiestHourOrders = maxCount;
    
    // Find most ordered food
    let topFood = "No orders";
    let topCount = 0;
    Object.entries(day.foodCounts).forEach(([food, count]) => {
      if (count > topCount) {
        topCount = count;
        topFood = food;
      }
    });
    day.mostOrderedFood = topFood;
    day.mostOrderedFoodCount = topCount;
    
    // Create items list string
    if (day.items && day.items.length > 0) {
      const itemCounts = {};
      day.items.forEach(item => {
        itemCounts[item] = (itemCounts[item] || 0) + 1;
      });
      const sortedItems = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]);
      day.foodList = sortedItems.map(([name, count]) => `${name} x${count}`).join(', ');
    } else {
      day.foodList = '-';
    }
  });
  
  console.log('📊 Final Report Data:', uniqueReportData);
  
  setRevenueReportData(uniqueReportData);
  
  if (uniqueReportData.length === 0) {
    alert('No orders found in the selected date range.');
  } else {
    const totalRevenue = uniqueReportData.reduce((sum, d) => sum + d.revenue, 0);
    const totalOrders = uniqueReportData.reduce((sum, d) => sum + d.orders, 0);
    alert(`📊 Report generated!\n\n📅 ${reportStartDate} to ${reportEndDate}\n📦 ${uniqueReportData.length} days with orders\n💰 Total Revenue: ETB ${totalRevenue.toFixed(2)}\n📋 Total Orders: ${totalOrders}`);
  }
};
<button
  onClick={() => {
    setRevenueReportData([]);
    console.log('🔄 Report data cleared');
  }}
  style={{
    padding: '6px 16px',
    borderRadius: '4px',
    border: 'none',
    background: '#EF4444',
    color: '#FFF',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  }}
>
  <i className="bi bi-x-circle"></i> Clear Report
</button>
 
const downloadRevenueReport = () => {
  console.log('📥 Downloading CSV report...');
  
  if (revenueReportData.length === 0) {
    alert('No data to download. Please generate a report first.');
    return;
  }

  try {
    // Create CSV header
    let csv = 'Date,Day,Orders,Revenue (ETB),Busiest Time,Most Ordered Food,Items\n';
    
    // Add each row
    revenueReportData.forEach(day => {
      const itemsList = day.foodList || day.items?.join('; ') || '-';
      csv += `${day.date},${day.day},${day.orders},${day.revenue.toFixed(2)},${day.busiestHour},${day.mostOrderedFood},"${itemsList}"\n`;
    });
    
    // Add total row
    const totalOrders = revenueReportData.reduce((sum, d) => sum + d.orders, 0);
    const totalRevenue = revenueReportData.reduce((sum, d) => sum + d.revenue, 0);
    csv += `\nTOTAL,,${totalOrders},${totalRevenue.toFixed(2)},,,`;
    
    console.log('📄 CSV Content:', csv);
    
    // Create and download file
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `revenue-report-${reportStartDate}-to-${reportEndDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    alert('✅ Report downloaded successfully!');
  } catch (error) {
    console.error('Error downloading report:', error);
    alert('❌ Failed to download report. Please try again.');
  }
};

// ===== DOWNLOAD REVENUE REPORT AS PDF (Print) =====
const printRevenueReport = () => {
  console.log('🖨️ Printing report...');
  
  if (revenueReportData.length === 0) {
    alert('No data to print. Please generate a report first.');
    return;
  }

  const totalOrders = revenueReportData.reduce((sum, d) => sum + d.orders, 0);
  const totalRevenue = revenueReportData.reduce((sum, d) => sum + d.revenue, 0);
  const restaurantName = restaurant?.name || 'Restaurant';

  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (!printWindow) {
    alert('Please allow popups to print the report.');
    return;
  }

  printWindow.document.write(`
    <html>
      <head>
        <title>Revenue Report - ${restaurantName}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 20px;
            background: #fff;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #D4AF7A;
            padding-bottom: 20px;
            margin-bottom: 20px;
          }
          .header h1 {
            color: #D4AF7A;
            font-size: 24px;
            margin: 0;
          }
          .header p {
            color: #666;
            margin: 5px 0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          th {
            background: #D4AF7A;
            color: #fff;
            padding: 10px;
            text-align: left;
          }
          td {
            padding: 8px 10px;
            border-bottom: 1px solid #eee;
          }
          .total-row {
            font-weight: bold;
            background: #f5f0eb;
          }
          .total-row td {
            border-top: 2px solid #D4AF7A;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #999;
            font-size: 12px;
          }
          @media print {
            body { padding: 10px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 Revenue Report</h1>
          <p><strong>${restaurantName}</strong></p>
          <p>Date Range: ${reportStartDate} to ${reportEndDate}</p>
          <p>Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Day</th>
              <th>Orders</th>
              <th>Revenue (ETB)</th>
              <th>Items</th>
            </tr>
          </thead>
          <tbody>
            ${revenueReportData.map((day, index) => `
              <tr>
                <td>${index + 1}</td>
                <td>${day.date}</td>
                <td>${day.day}</td>
                <td>${day.orders}</td>
                <td>ETB ${day.revenue.toFixed(2)}</td>
                <td>${day.items && day.items.length > 0 ? day.items.slice(0, 3).join(', ') + (day.items.length > 3 ? ` +${day.items.length - 3} more` : '') : '-'}</td>
              </tr>
            `).join('')}
            <tr class="total-row">
              <td colspan="3"><strong>TOTAL</strong></td>
              <td><strong>${totalOrders}</strong></td>
              <td><strong>ETB ${totalRevenue.toFixed(2)}</strong></td>
              <td></td>
            </tr>
          </tbody>
        </table>
        
        <div class="footer">
          <p>Generated from Menu Nova • ${new Date().toLocaleString()}</p>
        </div>
        
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          }
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
};
 
 
 
 

 

 


 {/* ===== TOP SELLING ITEMS ===== */}
<div style={styles.card}>
  <h3 style={styles.cardTitle}>
    <i className="bi bi-trophy" style={{ marginRight: "8px", color: '#F59E0B' }}></i> 
    {t('top_selling_items')}
  </h3>
  <div style={{ padding: "4px 0" }}>
    {stats.mostOrdered && stats.mostOrdered.length > 0 ? (
      stats.mostOrdered.map((item, index) => {
        const colors = ['#F59E0B', '#8B5CF6', '#06B6D4', '#10B981', '#EC4899'];
        return (
          <div key={index} style={{ 
            display: "flex", 
            justifyContent: "space-between", 
            alignItems: "center",
            padding: "8px 4px",
            borderBottom: index < stats.mostOrdered.length - 1 ? (isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #F1F5F9') : 'none'
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ 
                fontSize: "16px", 
                fontWeight: 700, 
                color: colors[index % colors.length],
                minWidth: "24px"
              }}>
                #{index + 1}
              </span>
              <span style={{ fontSize: "14px", fontWeight: 500, color: isDarkMode ? '#F8FAFC' : ink }}>
                {item.name}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ 
                fontSize: "12px", 
                fontWeight: 600, 
                color: colors[index % colors.length]
              }}>
                {item.count} {item.count === 1 ? 'order' : 'orders'}
              </span>
            </div>
          </div>
        );
      })
    ) : (
      <div style={{ textAlign: "center", padding: "30px 20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
        <i className="bi bi-emoji-frown" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
        <p style={{ fontSize: "14px" }}>No orders yet</p>
        <p style={{ fontSize: "12px" }}>Top selling items will appear here once you have orders</p>
      </div>
    )}
  </div>
</div>

 const generateEntranceQR = () => {
  const attendanceUrl = `${getAppOrigin()}/attendance/checkin/${restaurantId}`;
  setEntranceQRData(attendanceUrl);
  setShowEntranceQR(true);
  addNotification('system', 'Entrance QR Code generated!');
  return attendanceUrl;
};
  const updateOrderStatus = async (orderId, status) => {
  setOrdersError("");
  try {
    const backendStatus = normalizeOrderStatus(status);
    const response = await dashboardFetch(
      `${API}/api/orders/${restaurantId}/${orderId}`,
      {
        method: "PUT",
        headers: authHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          status: backendStatus,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Failed to update order status"
      );
    }

    await refreshOrdersRef.current?.();

    addNotification(
      "system",
      `Order ${orderId} status updated to ${backendStatus}`
    );

  } catch (error) {
    console.error(
      "❌ Failed to update order status:",
      error
    );

    setOrdersError(error.message || "Failed to update order status. Please try again.");
  }
};

const confirmCashPayment = async (order) => {
  if (order.payment?.method !== "cash" || order.payment?.status !== "pending") return;
  if (!window.confirm(`Confirm receipt of ETB ${Number(order.payment.amount).toFixed(2)} in cash for order ${order.id}?`)) return;
  setOrdersError("");
  try {
    const response = await dashboardFetch(
      `${API}/api/payments/${encodeURIComponent(restaurantId)}/${encodeURIComponent(order.id)}/confirm-cash`,
      { method: "POST", headers: authHeaders() }
    );
    const data = await response.json();
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || "Cash payment could not be confirmed.");
    }
    await refreshOrdersRef.current?.();
    addNotification("system", `Cash payment confirmed for order ${order.id}`);
  } catch (error) {
    console.error("Cash payment confirmation failed:", error);
    setOrdersError(error.message || "Cash payment could not be confirmed.");
  }
};

  const deleteOrder = async (orderId) => {
  if (!confirm("Delete this order?")) return;

  setOrdersError("");
  try {
    const response = await dashboardFetch(
      `${API}/api/orders/${restaurantId}/${orderId}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Failed to delete order"
      );
    }

    console.log(`🗑️ Order deleted from backend: ${orderId}`);

    await refreshOrdersRef.current?.();

    addNotification(
      "system",
      `Order ${orderId} deleted`
    );

  } catch (error) {
    console.error(
      "❌ Failed to delete order:",
      error
    );

    setOrdersError(error.message || "Failed to delete order. Please try again.");
  }
};
 
  const handleAddFood = async (e) => {
    e.preventDefault();
    if (!food.name?.trim() || food.price === "") {
      setFormError("Please enter food name and price.");
      return;
    }
    const price = parseFloat(food.price);
    if (!Number.isFinite(price) || price < 0) {
      setFormError("Please enter a valid price.");
      return;
    }
    setFormError("");
    const newFoods = [
      ...foods,
      {
        id: createUniqueId(),
        name: food.name.trim(),
        price,
        description: food.description?.trim() || "",
        category: food.category?.trim() || "",
        image: food.image || "",
        modifiers: food.modifiers || [],
        recommended: food.recommended === true,
      },
    ];
    const ok = await saveMenuToStorage(newFoods);
    if (!ok) {
      setFormError("Could not save to the server. Sign in again if your session expired.");
      return;
    }
    setFood({ name: "", price: "", description: "", category: "", image: "", modifiers: [], recommended: false });
    setShowAddFood(false);
    addNotification("system", "Menu item added");
  };

  
 
 const generateWaiterQR = () => {
  const waiterUrl = `${getAppOrigin()}/waiter/${restaurantId}`;
  setWaiterQRData(waiterUrl);
  setShowWaiterQR(true);
  addNotification('system', 'Waiter QR Code generated!');
  return waiterUrl;
};
  

  

  

  

  

  

  
   

const handleAddStaff = async (e) => {
  e.preventDefault();

  if (!newStaff.name || !newStaff.name.trim()) {
    alert("Please enter staff name");
    return;
  }

  if (!newStaff.role || !newStaff.role.trim()) {
    alert("Please enter staff role");
    return;
  }

  if (!newStaff.dailyRate || parseFloat(newStaff.dailyRate) <= 0) {
    alert("Please enter a valid daily rate (ETB)");
    return;
  }
  if (!/^\d{6,12}$/.test(String(newStaff.pin || ""))) {
    alert("Please enter a staff PIN with 6–12 digits.");
    return;
  }

  const dailyRateNum = parseFloat(newStaff.dailyRate);
  const member = {
    id: `EMP-${Date.now()}`,
    name: newStaff.name.trim(),
    role: newStaff.role.trim(),
    dailyRate: dailyRateNum,
    monthlySalary: dailyRateNum * 30,
    phone: newStaff.phone || "",
    pin: newStaff.pin || "",
    status: "Active",
    joinDate: new Date().toISOString().split("T")[0],
    createdAt: new Date().toISOString(),
  };

  try {
    const res = await dashboardFetch(`${API}/api/staff/${restaurantId}`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ member }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.message || "Could not save staff member.");
      return;
    }
    const saved = { ...member, ...(data.member || {}) };
    setTeamMembers((prev) => {
      const without = prev.filter((m) => String(m.id) !== String(saved.id));
      return [...without, saved];
    });
    setNewStaff({ name: "", role: "", phone: "", dailyRate: "", monthlySalary: "", pin: "" });
    setShowAddStaff(false);
    addNotification("system", `✅ Staff member ${saved.name} added (Daily Rate: ETB ${dailyRateNum})`);
  } catch (err) {
    console.error("Staff save failed:", err);
    alert("Could not reach the server. Check your connection and try again.");
  }
};
// ============================================================
// ===== STAFF CHECK-IN =====
// ============================================================
 
  // ============================================================
// ===== REMOVE STAFF =====
// ============================================================
const removeStaffMember = async (id) => {
  if (!confirm("Remove this staff member?")) return;
  try {
    const response = await dashboardFetch(`${BACKEND}/api/staff/${restaurantId}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Staff member could not be removed.');
    const updated = teamMembers.filter((member) => String(member.id) !== String(id));
    setTeamMembers(updated);
    calculatePayroll();
    addNotification('system', `🗑️ Staff member removed (${updated.length} remaining)`);
  } catch (error) {
    alert(error.message || 'Staff member could not be removed.');
  }
};

const refreshStaffMembers = async () => {
  try {
    const response = await dashboardFetch(`${API}/api/staff/${encodeURIComponent(restaurantId)}`, {
      headers: authHeaders(),
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data)) throw new Error(data.message || 'Staff could not be loaded.');
    setTeamMembers(data);
    return data;
  } catch (error) {
    alert(error.message || 'Staff could not be loaded.');
    return null;
  }
};

  // ============================================================
// ===== TOGGLE STAFF STATUS =====
// ============================================================
const toggleStaffStatus = async (id) => {
  const member = teamMembers.find((item) => String(item.id) === String(id));
  if (!member) return;
  const updatedMember = { ...member, status: member.status === 'Present' ? 'Absent' : 'Present' };
  try {
    const response = await dashboardFetch(`${BACKEND}/api/staff/${restaurantId}`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ member: updatedMember }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Staff status could not be updated.');
    setTeamMembers((current) => current.map((item) =>
      String(item.id) === String(id) ? { ...updatedMember, ...(data.member || {}) } : item
    ));
    addNotification('system', '🔄 Staff status updated');
  } catch (error) {
    alert(error.message || 'Staff status could not be updated.');
  }
};

   // ===== ADD TABLE =====
const addTable = async () => {
  const tableNumber = Number(newTable.table_number);
  const tableToSave = { 
    id: crypto.randomUUID(), 
    name: newTable.name.trim(), 
    table_number: tableNumber,
    status: 'Available', 
    capacity: Number(newTable.capacity)
  };
  if (!tableToSave.name || !Number.isSafeInteger(tableNumber) || tableNumber < 1 || tableNumber > 99999) {
    addNotification("system", "Enter a table name and a valid, positive table number.");
    return;
  }
  if (tables.some((table) => getTableNumber(table) === tableNumber)) {
    addNotification("system", `Table number ${tableNumber} is already in use.`);
    return;
  }
  if (!Number.isInteger(tableToSave.capacity) || tableToSave.capacity < 1) {
    addNotification("system", "Enter a valid table capacity.");
    return;
  }
  try {
    const response = await dashboardFetch(`${API}/api/tables/${restaurantId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(tableToSave),
    });
    const data = await response.json();
    if (!response.ok || !data.success || !data.item) {
      throw new Error(data.message || "Table could not be saved.");
    }
    tablesLoadVersionRef.current += 1;
    setTables((current) => {
      const updated = [
        ...current.filter((table) => String(table.id) !== String(data.item.id)),
        data.item,
      ];
      localStorage.setItem(`tables-${restaurantId}`, JSON.stringify(updated));
      return updated;
    });
    setTablesLoadError("");
    setTablesReloadCount((current) => current + 1);
  } catch (error) {
    addNotification("system", error.message);
    return;
  }
  setShowAddTable(false);
  setNewTable({ name: "", table_number: "", capacity: 4 });
  addNotification('system', `Table ${tableToSave.name} added`);
};
 // ===== DELETE TABLE =====
const deleteTable = async (tableId) => {
  if (!confirm("Delete this table?")) return;
  try {
    const response = await dashboardFetch(`${API}/api/tables/${restaurantId}/${encodeURIComponent(tableId)}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Table could not be deleted.");
    tablesLoadVersionRef.current += 1;
    setTables((current) => {
      const updated = current.filter((table) => String(table.id) !== String(tableId));
      localStorage.setItem(`tables-${restaurantId}`, JSON.stringify(updated));
      return updated;
    });
  } catch (error) {
    addNotification("system", error.message);
    return;
  }
  addNotification('system', 'Table deleted');
};

const deleteAllTables = async () => {
   await Promise.all(tables.map(async (table) => {
     const response = await dashboardFetch(
       `${API}/api/tables/${restaurantId}/${encodeURIComponent(table.id)}`,
       { method: "DELETE", headers: authHeaders() }
     );
     const data = await response.json();
     if (!response.ok || !data.success) {
       throw new Error(data.message || `Could not delete ${table.name}.`);
     }
   }));
};

const confirmDeleteAllTables = async () => {
   if (!confirm('⚠️ Delete ALL tables? This cannot be undone!')) return;
   try {
     await deleteAllTables();
     tablesLoadVersionRef.current += 1;
     setTables([]);
     localStorage.setItem(`tables-${restaurantId}`, JSON.stringify([]));
     addNotification('system', '🗑️ All tables deleted');
   } catch (error) {
     addNotification("system", error.message);
     loadData();
   }
};

  // ===== UPDATE TABLE STATUS =====
const updateTableStatus = async (tableId, status) => {
  try {
    const table = tables.find((item) => String(item.id) === String(tableId));
    if (!table) throw new Error("Table could not be found.");
    const response = await dashboardFetch(`${API}/api/tables/${restaurantId}/${encodeURIComponent(tableId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ ...table, table_number: getTableNumber(table), status }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Table status could not be saved.");
    tablesLoadVersionRef.current += 1;
    setTables((current) => {
      const updated = current.map((item) => String(item.id) === String(tableId) ? { ...item, status } : item);
      localStorage.setItem(`tables-${restaurantId}`, JSON.stringify(updated));
      return updated;
    });
  } catch (error) {
    addNotification("system", error.message);
  }
};
 const loadData = () => {
  console.log('🔄 loadData called...');
  setLoading(true);
  menuLoadedFromApiRef.current = false;
   setProfileLoading(true);
   setProfileLoaded(false);
   setProfileError("");
   setProfileSaved("");
  // ===== LOAD EXISTING MENU FIRST =====
     // ===== LOAD MENU FROM BACKEND =====
  fetch(`${API}/api/menu/${restaurantId}`)
    .then(res => res.json())
    .then(data => {
      const loadedFoods = Array.isArray(data.foods) ? data.foods : [];
      const loadedCategories = Array.isArray(data.categories)
        ? data.categories
        : collectMenuCategories([], loadedFoods).filter(
          (category) => category !== ALL_MENU_CATEGORIES && category !== UNCATEGORIZED_MENU_CATEGORY
        );
      setFoods(loadedFoods);
      setMenuCategories(loadedCategories);
      menuLoadedFromApiRef.current = true;
      console.log('📋 Menu loaded from backend:', loadedFoods.length, 'items');
    })
    .catch(e => {
      console.warn('Menu fetch failed, using empty:', e);
    });
  
  // ===== LOAD OTHER DATA =====
      // ===== LOAD TABLES FROM BACKEND =====
  dashboardFetch(`${API}/api/tables/${restaurantId}`, { headers: authHeaders() })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) {
        throw new Error(data.message || "Tables could not be loaded.");
      }
      setTables(data);
      localStorage.setItem(`tables-${restaurantId}`, JSON.stringify(data));
      console.log('📋 Tables loaded from backend:', data.length);
    })
    .catch(e => {
      console.warn('Tables fetch failed:', e);
    });
   // ===== LOAD STAFF FROM BACKEND =====
  dashboardFetch(`${API}/api/staff/${restaurantId}`, { headers: authHeaders() })
    .then(res => res.json())
    .then(data => {
      setTeamMembers(data || []);
      console.log('📋 Staff loaded from backend:', data?.length || 0);
    })
    .catch(e => {
      console.warn('Staff fetch failed:', e);
      setTeamMembers([]);
    });
  dashboardFetch(`${API}/api/attendance/${restaurantId}`, { headers: authHeaders() })
    .then(res => res.json())
    .then(data => {
      if (!data.success || !Array.isArray(data.records)) {
        throw new Error(data.message || "Attendance records could not be loaded.");
      }
      setAttendanceRecords(data.records);
    })
    .catch((error) => {
      console.error("Attendance load failed:", error);
      setAttendanceRecords([]);
    });
  dashboardFetch(`${API}/api/payroll/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.entries)) {
        throw new Error(data.message || "Payroll entries could not be loaded.");
      }
      setPayrollEntries(data.entries);
    })
    .catch((error) => {
      console.error("Payroll load failed:", error);
      addNotification("system", error.message || "Payroll entries could not be loaded.");
    });
    // ===== LOAD KITCHEN FROM BACKEND =====
  dashboardFetch(`${API}/api/kitchen/${restaurantId}`, { headers: authHeaders() })
    .then(res => res.json())
    .then(data => {
      setKitchenOrders(data || []);
      console.log('📋 Kitchen loaded from backend:', data?.length || 0);
    })
    .catch(e => {
      console.warn('Kitchen fetch failed:', e);
      setKitchenOrders([]);
    });
   // ===== LOAD INVENTORY FROM BACKEND =====
  dashboardFetch(`${API}/api/inventory/${restaurantId}`, { headers: authHeaders() })
    .then(res => res.json())
    .then(data => {
      setInventory(data || []);
      console.log('📋 Inventory loaded from backend:', data?.length || 0);
    })
    .catch(e => {
      console.warn('Inventory fetch failed:', e);
      setInventory([]);
    });
    // ===== LOAD CAMPAIGNS FROM BACKEND =====
  dashboardFetch(`${API}/api/campaigns/${restaurantId}`, { headers: authHeaders() })
    .then(res => res.json())
    .then(data => {
      setCampaigns(data || []);
      console.log('📋 Campaigns loaded from backend:', data?.length || 0);
    })
    .catch(e => {
      console.warn('Campaigns fetch failed:', e);
      setCampaigns([]);
    });
  
  // ===== LOAD RESTAURANT FROM BACKEND =====
dashboardFetch(`${API}/api/restaurants/${restaurantId}`, { headers: authHeaders() })
  .then(async (res) => {
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error("The restaurant profile response was invalid.");
    }
    if (!res.ok || !data?.id) {
      throw new Error(data?.message || "Restaurant profile could not be loaded.");
    }
    return data;
  })
  .then(data => {
    setRestaurant(data);
    setFormData({
      name: data.name || "",
      email: data.email || "",
      phone: data.phone || "",
    });
    setProfileLoaded(true);
    const localList = JSON.parse(localStorage.getItem("restaurants") || "[]");
    const filtered = localList.filter(r => String(r.id) !== String(restaurantId));
    localStorage.setItem("restaurants", JSON.stringify([...filtered, data]));
  })
  .catch(e => {
    console.warn("Restaurant fetch failed:", e);
    setProfileError(e.message || "Restaurant profile could not be loaded.");
    // Fallback to localStorage
    const localList = JSON.parse(localStorage.getItem("restaurants") || "[]");
    const found = localList.find(r => String(r.id) === String(restaurantId));
    setRestaurant(found || { name: 'Menu Nova' });
  })
  .finally(() => {
    setProfileLoading(false);
  });

  setLoading(false);

};

useEffect(() => {
  if (restaurantId) loadData();
  // The route restaurant ID is the lifecycle key for this dashboard's tenant data.
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [restaurantId]);
  
  const addInventoryItem = () => {
    if (!newInventory.name || !newInventory.quantity) {
      alert("Please enter name and quantity");
      return;
    }
    const item = {
      id: Date.now(),
      name: newInventory.name,
      quantity: parseFloat(newInventory.quantity),
      unit: newInventory.unit || "kg",
      threshold: parseFloat(newInventory.threshold) || 10,
    };
    const updated = [...inventory, item];
    setInventory(updated);
    localStorage.setItem(`inventory-${restaurantId}`, JSON.stringify(updated));
    setNewInventory({ name: "", quantity: "", unit: "kg", threshold: "" });
    setShowAddInventory(false);
    addNotification('system', `Inventory item "${item.name}" added`);
  };

  const deleteInventoryItem = (id) => {
    if (!confirm("Delete this inventory item?")) return;
    const updated = inventory.filter(item => item.id !== id);
    setInventory(updated);
    localStorage.setItem(`inventory-${restaurantId}`, JSON.stringify(updated));
  };

  const reorderItem = (id) => {
    const item = inventory.find(i => i.id === id);
    if (item) {
      const updated = inventory.map(i => i.id === id ? { ...i, quantity: i.threshold * 2 } : i);
      setInventory(updated);
      localStorage.setItem(`inventory-${restaurantId}`, JSON.stringify(updated));
      addNotification('system', `Reordered ${item.name}`);
    }
  };
 
  

  
<button
  onClick={() => {
    console.log('🔍 TABLES DEBUG:');
    console.log('📋 tables state:', tables);
    console.log('📋 tables state length:', tables.length);
    
    const restaurantId = window.location.pathname.split('/').pop();
    const stored = JSON.parse(localStorage.getItem(`tables-${restaurantId}`) || "[]");
    console.log('📋 tables in localStorage:', stored);
    console.log('📋 localStorage length:', stored.length);
    
    if (stored.length > 0 && tables.length === 0) {
      console.log('❌ Tables exist in localStorage but NOT in state!');
      console.log('🔄 Force loading tables...');
      setTables(stored);
    }
    
    alert(`State: ${tables.length} tables | localStorage: ${stored.length} tables`);
  }}
  style={{
    padding: '8px 16px',
    borderRadius: '6px',
    border: 'none',
    background: '#8B5CF6',
    color: '#FFF',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  }}
>
  <i className="bi bi-bug"></i> Check Tables
</button>
// ===== FORCE LOAD TABLES =====
  const createCampaign = () => {
    if (!newCampaign.name) {
      alert("Please enter a campaign name");
      return;
    }
    const campaign = {
      id: Date.now(),
      name: newCampaign.name,
      description: newCampaign.description || "No description",
      discount: newCampaign.discount || "0%",
      startDate: newCampaign.startDate || new Date().toISOString().split('T')[0],
      endDate: newCampaign.endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'Active',
      createdAt: new Date().toISOString(),
    };
    const updated = [...campaigns, campaign];
    setCampaigns(updated);
    localStorage.setItem(`campaigns-${restaurantId}`, JSON.stringify(updated));
    setNewCampaign({ name: "", description: "", discount: "", startDate: "", endDate: "" });
    setShowCampaignModal(false);
    addNotification('system', `Campaign "${campaign.name}" created`);
  };

  const toggleCampaignStatus = (id) => {
    const updated = campaigns.map(c => c.id === id ? { ...c, status: c.status === 'Active' ? 'Paused' : 'Active' } : c);
    setCampaigns(updated);
    localStorage.setItem(`campaigns-${restaurantId}`, JSON.stringify(updated));
    addNotification('system', `Campaign status updated`);
  };

  const deleteCampaign = (id) => {
    if (!confirm("Delete this campaign?")) return;
    const updated = campaigns.filter(c => c.id !== id);
    setCampaigns(updated);
    localStorage.setItem(`campaigns-${restaurantId}`, JSON.stringify(updated));
  };
 
  const startEditShifts = () => {
    setEditShiftData({
      morningStart: shiftSettings.morning.start,
      morningEnd: shiftSettings.morning.end,
      nightStart: shiftSettings.night.start,
      nightEnd: shiftSettings.night.end,
    });
    setIsEditingShifts(true);
  };

  const cancelEditShifts = () => {
    setIsEditingShifts(false);
  };

  const saveShiftSettings = () => {
    const newShifts = {
      morning: { start: editShiftData.morningStart, end: editShiftData.morningEnd },
      night: { start: editShiftData.nightStart, end: editShiftData.nightEnd },
    };
    setShiftSettings(newShifts);
    localStorage.setItem(`shifts-${restaurantId}`, JSON.stringify(newShifts));
    setIsEditingShifts(false);
    addNotification('system', 'Shift settings updated');
  };
const [, setWaiterCalls] = useState([]);
useEffect(() => {
  const key = `waiter-calls-${restaurantId}`;

  const loadCalls = () => {
    try {
      setWaiterCalls(JSON.parse(localStorage.getItem(key) || '[]'));
    } catch (error) {
      console.error('Failed to parse waiter calls:', error);
      setWaiterCalls([]);
    }
  };

  loadCalls();
  const handleStorage = (event) => {
    if (event.key === key) loadCalls();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener('waiter-calls-updated', loadCalls);
  const interval = setInterval(loadCalls, 3000);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('waiter-calls-updated', loadCalls);
    clearInterval(interval);
  };
}, [restaurantId]);

  // Call Waiter function
 
    
 
const handleAnonymousFeedbackSubmit = async (rating, message, tableNumber) => {
  if (!rating || rating < 1 || rating > 5) {
    alert('⚠️ Please select a rating (1-5 stars)');
    return;
  }
  try {
    const response = await dashboardFetch(`${API}/api/reviews`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        restaurantId,
        rating,
        message: message || "",
        tableNumber: tableNumber || null,
        serviceMode: restaurant?.serviceMode || restaurant?.service_mode || "waiter",
      }),
    });
    const data = await response.json();
    if (!response.ok || !data?.success) throw new Error(data?.message || "Could not submit feedback.");
    await reviewsRefreshRef.current?.();
    addNotification('feedback', '✅ Thank you for your feedback!');
    setShowRatingModal(false);
  } catch (error) {
    console.error('Error saving review:', error);
    addNotification('error', error.message || 'Could not save your review. Please try again.');
  }
}; 

// Generate random 6-digit code


// Enable 2FA - Generate and show code


// Verify 2FA code


// Disable 2FA


// Check if 2FA is enabled


// Handle 2FA login verification

const generateTableQR = (tableNumber) => {
  const menuUrl = publicMenuUrl(restaurantId, tableNumber);
  
  setSelectedQR({ 
    name: `Table ${tableNumber} - Menu QR`, 
    data: menuUrl,
    type: 'table',
    table: tableNumber
  });
  setShowQRModal(true);
  addNotification('system', `📋 QR Code generated for Table ${tableNumber}`);
  return menuUrl;
};

// Print all table QR codes
 
{/* ===== REVENUE REPORT BUTTON ===== */}
<div style={{ 
  display: 'flex', 
  gap: '10px', 
  marginBottom: '16px', 
  flexWrap: 'wrap',
  padding: '12px 16px',
  background: isDarkMode ? 'rgba(59,130,246,0.08)' : '#EFF4FF',
  borderRadius: '8px',
  border: `1px solid ${isDarkMode ? 'rgba(59,130,246,0.2)' : '#BFDBFE'}`
}}>
  <button
    onClick={() => setShowRevenueReport(!showRevenueReport)}
    style={{
      padding: '8px 20px',
      borderRadius: '6px',
      border: 'none',
      background: `linear-gradient(135deg, ${blue}, ${blueDark})`,
      color: '#FFF',
      fontWeight: 600,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: '6px'
    }}
  >
    <i className="bi bi-calendar3"></i> {showRevenueReport ? 'Hide Revenue Report' : 'Show Revenue Report'}
  </button>
</div>
{/* ===== REVENUE REPORT TABLE ===== */}
 {/* ===== REVENUE REPORT TABLE ===== */}
{showRevenueReport && (
  <div style={styles.card}>
    <div style={{ 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '10px',
      marginBottom: '16px'
    }}>
      <h3 style={styles.cardTitle}>
        <i className="bi bi-calendar3" style={{ marginRight: '8px', color: blue }}></i>
        Revenue by Date
        <span style={{ fontSize: '12px', fontWeight: 400, color: isDarkMode ? '#94A3B8' : '#64748B', marginLeft: '8px' }}>
          (with Busiest Time & Top Food)
        </span>
      </h3>
      
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <label style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>From:</label>
          <input
            type="date"
            value={reportStartDate}
            onChange={(e) => setReportStartDate(e.target.value)}
            style={{
              padding: '4px 8px',
              borderRadius: '4px',
              border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
              color: isDarkMode ? '#F8FAFC' : ink,
              fontSize: '12px'
            }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <label style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>To:</label>
          <input
            type="date"
            value={reportEndDate}
            onChange={(e) => setReportEndDate(e.target.value)}
            style={{
              padding: '4px 8px',
              borderRadius: '4px',
              border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
              color: isDarkMode ? '#F8FAFC' : ink,
              fontSize: '12px'
            }}
          />
        </div>
        <button
          onClick={generateRevenueReport}
          style={{
            padding: '6px 16px',
            borderRadius: '4px',
            border: 'none',
            background: `linear-gradient(135deg, ${green}, ${green}dd)`,
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <i className="bi bi-search"></i> Generate
        </button>
      </div>
    </div>
    
    {/* ===== DOWNLOAD BUTTONS ===== */}
    {revenueReportData.length > 0 && (
      <div style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '16px',
        flexWrap: 'wrap',
        padding: '10px',
        background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
        borderRadius: '6px',
        border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0'
      }}>
        <button
          onClick={downloadRevenueReport}
          style={{
            padding: '6px 16px',
            borderRadius: '4px',
            border: 'none',
            background: `linear-gradient(135deg, #10B981, #059669)`,
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-file-earmark-excel"></i> Download CSV
        </button>
        
        <button
          onClick={printRevenueReport}
          style={{
            padding: '6px 16px',
            borderRadius: '4px',
            border: 'none',
            background: `linear-gradient(135deg, #8B5CF6, #6D28D9)`,
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-printer"></i> Print / PDF
        </button>
        
        <button
          onClick={() => {
            let text = `Revenue Report (with Busiest Time & Top Food)\n${reportStartDate} to ${reportEndDate}\n\n`;
            text += `Date\tDay\tOrders\tRevenue\tBusiest Time\tMost Ordered Food\tItems\n`;
            revenueReportData.forEach(day => {
              text += `${day.date}\t${day.day}\t${day.orders}\t${day.revenue.toFixed(2)}\t${day.busiestHour}\t${day.mostOrderedFood}\t${day.foodList}\n`;
            });
            const totalOrders = revenueReportData.reduce((sum, d) => sum + d.orders, 0);
            const totalRevenue = revenueReportData.reduce((sum, d) => sum + d.revenue, 0);
            text += `\nTOTAL\t\t${totalOrders}\t${totalRevenue.toFixed(2)}\t\t\t`;
            
            navigator.clipboard.writeText(text).then(() => {
              alert('✅ Report copied to clipboard!');
            }).catch(() => {
              alert('❌ Failed to copy to clipboard.');
            });
          }}
          style={{
            padding: '6px 16px',
            borderRadius: '4px',
            border: 'none',
            background: `linear-gradient(135deg, #3B82F6, #1D4ED8)`,
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-clipboard"></i> Copy
        </button>
      </div>
    )}
    
    {/* ===== TABLE ===== */}
    {revenueReportData.length === 0 ? (
      <div style={{ 
        textAlign: 'center', 
        padding: '30px', 
        color: isDarkMode ? '#94A3B8' : '#64748B' 
      }}>
        <i className="bi bi-calendar" style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}></i>
        <p>Select a date range and click "Generate Report"</p>
      </div>
    ) : (
      <div style={{ overflowX: 'auto' }}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>#</th>
              
              <th style={styles.th}>Revenue (ETB)</th>
              <th style={styles.th}>Busiest Time</th>
              <th style={styles.th}>Most Ordered Food</th>
              <th style={styles.th}>Items</th>
            </tr>
          </thead>
          <tbody>
            {revenueReportData.map((day, index) => (
              <tr key={day.date} style={styles.tr}>
                <td style={styles.td}>{index + 1}</td>
                <td style={styles.td}>
                  <span style={{ fontWeight: 500 }}>{day.date}</span>
                </td>
                <td style={styles.td}>
                  <span style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 500,
                    background: isDarkMode ? 'rgba(212,175,122,0.15)' : 'rgba(212,175,122,0.1)',
                    color: gold
                  }}>
                    {day.day}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 600,
                    background: isDarkMode ? 'rgba(59,130,246,0.15)' : 'rgba(59,130,246,0.1)',
                    color: blue
                  }}>
                    {day.orders}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{
                    fontWeight: 700,
                    color: green,
                    fontSize: '14px'
                  }}>
                    ETB {day.revenue.toFixed(2)}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 500,
                    background: isDarkMode ? 'rgba(249,115,22,0.15)' : '#FEF3C7',
                    color: '#F97316'
                  }}>
                    <i className="bi bi-clock"></i> {day.busiestHour}
                    {day.busiestHourOrders > 0 && ` (${day.busiestHourOrders} orders)`}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 500,
                    background: isDarkMode ? 'rgba(139,92,246,0.15)' : '#EDE9FE',
                    color: '#8B5CF6'
                  }}>
                    <i className="bi bi-trophy"></i> {day.mostOrderedFood}
                    {day.mostOrderedFoodCount > 0 && ` (${day.mostOrderedFoodCount})`}
                  </span>
                </td>
                <td style={styles.td}>
                  <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                    {day.foodList || '-'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ 
              borderTop: `2px solid ${isDarkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0'}`,
              fontWeight: 700
            }}>
              <td colSpan="3" style={{ ...styles.td, fontWeight: 700 }}>
                TOTAL
              </td>
              <td style={{ ...styles.td, fontWeight: 700, color: blue }}>
                {revenueReportData.reduce((sum, d) => sum + d.orders, 0)}
              </td>
              <td style={{ ...styles.td, fontWeight: 700, color: green, fontSize: '16px' }}>
                ETB {revenueReportData.reduce((sum, d) => sum + d.revenue, 0).toFixed(2)}
              </td>
              <td colSpan="3" style={styles.td}></td>
            </tr>
          </tfoot>
        </table>
        
        {/* ===== REPORT SUMMARY ===== */}
        <div style={{ 
          marginTop: '16px',
          padding: '12px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
          borderRadius: '8px',
          border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`
        }}>
          <div>
            <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>Days with orders</span>
            <div style={{ fontSize: '20px', fontWeight: 700, color: isDarkMode ? '#F8FAFC' : ink }}>
              {revenueReportData.length}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>Total Orders</span>
            <div style={{ fontSize: '20px', fontWeight: 700, color: blue }}>
              {revenueReportData.reduce((sum, d) => sum + d.orders, 0)}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>Total Revenue</span>
            <div style={{ fontSize: '20px', fontWeight: 700, color: green }}>
              ETB {revenueReportData.reduce((sum, d) => sum + d.revenue, 0).toFixed(2)}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>Average Daily Revenue</span>
            <div style={{ fontSize: '20px', fontWeight: 700, color: purple }}>
              ETB {(revenueReportData.reduce((sum, d) => sum + d.revenue, 0) / revenueReportData.length).toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    )}
  </div>
)}
// Generate QR for all tables at once
const generateAllTableQRs = () => {
  if (tables.length === 0) {
    alert('No tables found. Please add tables first.');
    return;
  }
  
  const qrData = tables.map(table => {
    const tableNumber = getTableNumber(table);
    return {
      tableName: table.name,
      tableNumber,
      url: publicMenuUrl(restaurantId, tableNumber)
    };
  });
  
  // Create a printable version
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(`
      <html>
        <head>
          <title>Table QR Codes - ${restaurant?.name || 'Restaurant'}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5; }
            .header { text-align: center; margin-bottom: 30px; }
            .header h1 { color: #D4AF7A; }
            .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px; }
            .card { background: white; border-radius: 12px; padding: 20px; text-align: center; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .card h3 { margin: 0 0 10px 0; color: #333; }
            .card .table-number { font-size: 24px; font-weight: bold; color: #D4AF7A; }
            .card .link { font-size: 11px; color: #666; word-break: break-all; margin-top: 8px; }
            .card .qr-img { width: 150px; height: 150px; margin: 10px auto; display: block; }
            @media print { .no-print { display: none; } body { background: white; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>📋 Table QR Codes</h1>
            <p>${restaurant?.name || 'Restaurant'} - Scan to view menu</p>
          </div>
          <div class="grid">
            ${qrData.map(table => `
              <div class="card">
                <div class="table-number">${table.tableName}</div>
                <img class="qr-img" src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(table.url)}" alt="${table.tableName}" />
                <div class="link">${table.url}</div>
                <p style="font-size:10px;color:#999;">Scan to view menu</p>
              </div>
            `).join('')}
          </div>
          <div style="text-align:center;margin-top:30px;font-size:12px;color:#999;">
            Generated from Menu Nova • ${new Date().toLocaleString()}
          </div>
          <script>window.onload = function() { window.print(); } </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }
};
 

 // Send waiter call from table — now saves to BACKEND + localStorage
const sendWaiterCall = async (tableNumber, message = 'Customer needs assistance') => {
  const callId = `CALL-${createUniqueId()}`;
  const call = {
    id: callId,
    table: tableNumber,
    message: message,
    timestamp: new Date().toISOString(),
    status: 'pending',
    type: 'waiter_call'
  };

  // Save to localStorage (instant)
  const existingCalls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || '[]');
  const updatedCalls = [call, ...existingCalls];
  localStorage.setItem(`waiter-calls-${restaurantId}`, JSON.stringify(updatedCalls));
  setActiveCalls(updatedCalls);

  // Save to BACKEND (cross-device)
  try {
    await dashboardFetch(`${API}/api/waiter-calls/${restaurantId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: tableNumber, message })
    });
    console.log(`✅ Waiter call sent to backend for Table ${tableNumber}`);
  } catch (e) {
    console.warn("Backend waiter call failed:", e);
  }

  addNotification('system', `🔔 Call from Table ${tableNumber}: ${message}`);
  return call;
};

 // Accept waiter call — updates BACKEND + localStorage

   

 
  
const generateIndividualWaiterQR = (waiter) => {
  const waiterUrl = `${getAppOrigin()}/waiter/${restaurantId}/${waiter.id}`;
  setSelectedWaiterForQR({
    name: waiter.name,
    url: waiterUrl,
    data: JSON.stringify({
      type: 'waiter',
      restaurantId: restaurantId,
      waiterId: waiter.id,
      waiterName: waiter.name,
      url: waiterUrl,
      timestamp: new Date().toISOString(),
      version: '2.0'
    })
  });
  // Show in modal
  setSelectedQR({
    name: `${waiter.name} - Waiter QR`,
    data: waiterUrl,
    type: 'waiter',
    waiterId: waiter.id,
    waiterName: waiter.name
  });
  setShowQRModal(true);
}; 
  const [editSettingsData, setEditSettingsData] = useState({ name: "", owner: "", phone: "", address: "", serviceMode: "waiter" });

   
 
// Handle settings input changes


  
 
 const renderShiftSettings = () => {
  return (
    <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-clock-fill" style={{ marginRight: "8px", color: blue }}></i> 
          {t('shift_settings') || 'Shift Settings'}
        </h3>
        <div style={{ display: "flex", gap: "8px" }}>
          {isEditingShifts ? (
            <>
              <button 
                style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "12px" }} 
                onClick={cancelEditShifts}
              >
                {t('cancel') || 'Cancel'}
              </button>
              <button 
                style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }} 
                onClick={saveShiftSettings}
              >
                <i className="bi bi-check2"></i> {t('save_settings') || 'Save Settings'}
              </button>
            </>
          ) : (
            <button 
              style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }}
              onClick={startEditShifts}
            >
              <i className="bi bi-pencil"></i> {t('edit_shifts') || 'Edit Shifts'}
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginTop: "20px" }}>
        {/* Morning Shift */}
        <div style={{ 
          padding: "16px", 
          borderRadius: "8px", 
          background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', 
          border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' 
        }}>
          <h4 style={{ 
            fontSize: "14px", 
            fontWeight: 600, 
            marginBottom: "12px", 
            color: isDarkMode ? '#F8FAFC' : ink 
          }}>
            <i className="bi bi-sun" style={{ color: '#F59E0B', marginRight: "6px" }}></i> 
            {t('morning_shift') || 'Morning Shift'}
          </h4>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('start_time') || 'Start Time'}
            </label>
            <input 
              type="time" 
              style={{ 
                ...styles.formInput, 
                background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', 
                color: isDarkMode ? '#F8FAFC' : ink 
              }} 
              value={isEditingShifts ? editShiftData.morningStart : shiftSettings.morning.start}
              onChange={(e) => isEditingShifts ? setEditShiftData({...editShiftData, morningStart: e.target.value}) : null}
              disabled={!isEditingShifts}
            />
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('end_time') || 'End Time'}
            </label>
            <input 
              type="time" 
              style={{ 
                ...styles.formInput, 
                background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', 
                color: isDarkMode ? '#F8FAFC' : ink 
              }} 
              value={isEditingShifts ? editShiftData.morningEnd : shiftSettings.morning.end}
              onChange={(e) => isEditingShifts ? setEditShiftData({...editShiftData, morningEnd: e.target.value}) : null}
              disabled={!isEditingShifts}
            />
          </div>
        </div>

        {/* Night Shift */}
        <div style={{ 
          padding: "16px", 
          borderRadius: "8px", 
          background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', 
          border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' 
        }}>
          <h4 style={{ 
            fontSize: "14px", 
            fontWeight: 600, 
            marginBottom: "12px", 
            color: isDarkMode ? '#F8FAFC' : ink 
          }}>
            <i className="bi bi-moon" style={{ color: '#8B5CF6', marginRight: "6px" }}></i> 
            {t('night_shift') || 'Night Shift'}
          </h4>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('start_time') || 'Start Time'}
            </label>
            <input 
              type="time" 
              style={{ 
                ...styles.formInput, 
                background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', 
                color: isDarkMode ? '#F8FAFC' : ink 
              }} 
              value={isEditingShifts ? editShiftData.nightStart : shiftSettings.night.start}
              onChange={(e) => isEditingShifts ? setEditShiftData({...editShiftData, nightStart: e.target.value}) : null}
              disabled={!isEditingShifts}
            />
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('end_time') || 'End Time'}
            </label>
            <input 
              type="time" 
              style={{ 
                ...styles.formInput, 
                background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', 
                color: isDarkMode ? '#F8FAFC' : ink 
              }} 
              value={isEditingShifts ? editShiftData.nightEnd : shiftSettings.night.end}
              onChange={(e) => isEditingShifts ? setEditShiftData({...editShiftData, nightEnd: e.target.value}) : null}
              disabled={!isEditingShifts}
            />
          </div>
        </div>
      </div>

      {/* ===== BUTTONS ===== */}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
        {!isEditingShifts ? (
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "8px 20px", fontSize: "13px" }}
            onClick={startEditShifts}
          >
            <i className="bi bi-pencil"></i> {t('edit_shifts') || 'Edit Shifts'}
          </button>
        ) : (
          <>
            <button 
              style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "8px 20px", fontSize: "13px" }}
              onClick={cancelEditShifts}
            >
              {t('cancel') || 'Cancel'}
            </button>
            <button 
              style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "8px 20px", fontSize: "13px" }}
              onClick={saveShiftSettings}
            >
              <i className="bi bi-check2"></i> {t('save_settings') || 'Save Settings'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
// Handle new password input with strength check


 
 // In OwnerDashboard.jsx
const handlePasswordChange = async () => {
  setPasswordError('');
  setPasswordSuccess('');

  if (!currentPassword) {
    setPasswordError('Please enter current password');
    return;
  }
  if (!newPassword) {
    setPasswordError('Please enter new password');
    return;
  }
  if (newPassword.length < 6) {
    setPasswordError('Password must be at least 6 characters');
    return;
  }
  if (newPassword !== confirmPassword) {
    setPasswordError('Passwords do not match');
    return;
  }

  try {
    const res = await dashboardFetch(`${API}/api/owner-change-password`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ restaurantId, currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setPasswordError(data.message || "Could not change password");
      return;
    }
  } catch {
    setPasswordError("Cannot reach the server.");
    return;
  }

  localStorage.removeItem('ownerPassword');
  setPasswordSuccess('Password changed successfully!');
  setCurrentPassword('');
  setNewPassword('');
  setConfirmPassword('');
  setPasswordStrength(0);
  setPasswordStrengthText('');

  addNotification('system', '✅ Password changed successfully!');
  setTimeout(() => setPasswordSuccess(''), 3000);
};

 
 
const removePhoto = () => {
  if (!confirm('Remove profile photo?')) return;
  setProfilePhoto(null);
  setProfilePhotoPreview(null);
  setLocalPhoto(null);
  localStorage.removeItem(`profilePhoto-${restaurantId}`);
  addNotification('system', 'Photo removed');
};
const handleSaveProfile = async () => {
  setProfileError("");
  setProfileSaved("");
  if (!profileLoaded) {
    setProfileError("Restaurant profile is not loaded. Reload the dashboard and try again.");
    return;
  }

  const name = formData.name.trim();
  const email = formData.email.trim().toLowerCase();
  const phone = formData.phone.trim();
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const phoneDigitCount = phone.replace(/\D/g, "").length;
  const phoneIsValid = !phone || (
    phone.length <= 40 &&
    /^\+?[\d\s().-]+$/.test(phone) &&
    phoneDigitCount >= 7 &&
    phoneDigitCount <= 15
  );
  if (!name || name.length > 120) {
    setProfileError("Restaurant name must be between 1 and 120 characters.");
    return;
  }
  if (!email || email.length > 254 || !emailIsValid) {
    setProfileError("Enter a valid restaurant email address.");
    return;
  }
  if (!phoneIsValid) {
    setProfileError("Enter a valid phone number or leave it blank.");
    return;
  }

  setProfileSaving(true);
  try {
    const response = await dashboardFetch(`${API}/api/restaurants/${encodeURIComponent(restaurantId)}`, {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ name, email, phone }),
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("The restaurant profile response was invalid.");
    }
    if (!response.ok || !data.success || !data.restaurant?.id) {
      throw new Error(data.message || "Restaurant profile could not be saved.");
    }

    setRestaurant(current => ({ ...current, ...data.restaurant }));
    setFormData({
      name: data.restaurant.name || "",
      email: data.restaurant.email || "",
      phone: data.restaurant.phone || "",
    });
    setProfileSaved("Restaurant profile saved.");
    addNotification("system", "Restaurant profile saved.");
  } catch (error) {
    setProfileError(error.message || "Restaurant profile could not be saved.");
  } finally {
    setProfileSaving(false);
  }
};

const updateProfileField = (field, value) => {
  setFormData(current => ({ ...current, [field]: value }));
  setProfileError("");
  setProfileSaved("");
};

  const clearAllNotifications = () => {
    setNotifications([]);
  };
 
  

   
// Password Strength
const calculatePasswordStrength = (password) => {
  let strength = 0;
  if (password.length >= 8) strength += 25;
  if (password.length >= 12) strength += 25;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength += 25;
  if (/\d/.test(password)) strength += 12.5;
  if (/[^a-zA-Z0-9]/.test(password)) strength += 12.5;
  setPasswordStrength(Math.min(strength, 100));
  if (strength < 30) setPasswordStrengthText("Weak");
  else if (strength < 60) setPasswordStrengthText("Fair");
  else if (strength < 80) setPasswordStrengthText("Good");
  else setPasswordStrengthText("Strong");
};

const getStrengthColor = () => {
  if (passwordStrength < 30) return '#EF4444';
  if (passwordStrength < 60) return '#F59E0B';
  if (passwordStrength < 80) return '#8B5CF6';
  return '#10B981';
};

const getPinStrengthColor = () => {
  if (newPIN.length === 4 && /^\d+$/.test(newPIN)) return '#10B981';
  if (newPIN.length > 0) return '#F59E0B';
  return '#94A3B8';
};

 

// Handle PIN Change
const handlePINChange = async () => {
  setPinError("");
  setPinSuccess("");

  const existing = localStorage.getItem("adminPinHash");
  if (existing && (await hashPin(currentPIN)) !== existing) {
    setPinError("Current PIN is incorrect");
    return;
  }
  if (!newPIN || newPIN.length !== 4 || !/^\d+$/.test(newPIN)) {
    setPinError("PIN must be exactly 4 digits");
    return;
  }
  if (newPIN !== confirmPIN) {
    setPinError("PINs do not match");
    return;
  }

  try {
    const res = await dashboardFetch(`${API}/api/owner-change-pin`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ restaurantId, newPin: newPIN }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setPinError(data.message || "Could not update PIN");
      return;
    }
  } catch {
    setPinError("Cannot reach the server.");
    return;
  }

  localStorage.setItem("adminPinHash", await hashPin(newPIN));
  localStorage.removeItem("adminPIN");
  setPinSuccess("PIN changed successfully!");
  setCurrentPIN("");
  setNewPIN("");
  setConfirmPIN("");
  addNotification('system', 'PIN changed successfully!');
  setTimeout(() => setPinSuccess(""), 3000);
};
 // ===== FORCE LOAD ORDERS AND UPDATE STATS =====



// ===== PROFILE TAB - WITH REAL PHOTO UPLOAD =====
 
const handleSettingsToggle = (section, key) => {
  if (section === 'notifications') {
    setNotificationSettings(prev => ({ ...prev, [key]: !prev[key] }));
  } else if (section === 'restaurant') {
    setRestaurantSettings(prev => ({ ...prev, [key]: !prev[key] }));
  } else if (section === 'backup') {
    setBackupSettings(prev => ({ ...prev, [key]: !prev[key] }));
  }
};

const handleRecommendationSubmit = async (rating, message, tableNumber) => {
  if (!rating || rating < 1 || rating > 5) {
    alert('⚠️ Please select a rating');
    return;
  }
  try {
    const response = await dashboardFetch(`${API}/api/reviews`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        restaurantId,
        rating,
        message: message || "",
        tableNumber: tableNumber || null,
        serviceMode: restaurant?.serviceMode || restaurant?.service_mode || "waiter",
      }),
    });
    const data = await response.json();
    if (!response.ok || !data?.success) throw new Error(data?.message || "Could not submit feedback.");
    await reviewsRefreshRef.current?.();
    addNotification('feedback', '✅ Thank you for your feedback!');
    setShowRecommendationModal(false);
  } catch (error) {
    console.error('Error saving:', error);
    addNotification('error', error.message || 'Could not save. Please try again.');
  }
};  
useEffect(() => {
  if (restaurantId && !menuLoadedFromApiRef.current) {
    console.log('🔄 Loading menu on page load/refresh...');
    const menuData = JSON.parse(localStorage.getItem(`menu-${restaurantId}`) || "null");
    if (menuData?.foods) {
      setFoods(menuData.foods);
      setMenuCategories(Array.isArray(menuData.categories) ? menuData.categories : []);
      console.log('📋 Menu loaded on refresh:', menuData.foods.length, 'items');
    }
  }
}, [restaurantId]);
useEffect(() => {
  const interval = setInterval(() => {
    if (restaurantId) {
      const kitchenData = JSON.parse(localStorage.getItem(`kitchen-${restaurantId}`) || "[]");
      // Only update if there's a change
      if (kitchenData.length !== kitchenOrders.length) {
        console.log('🔄 Kitchen orders changed, updating...');
        setKitchenOrders(kitchenData);
      }
    }
  }, 5000); // Check every 5 seconds
  
  return () => clearInterval(interval);
}, [restaurantId, kitchenOrders.length]);
useEffect(() => {
  if (restaurantId) {
    const savedSettings = JSON.parse(localStorage.getItem(`business-settings-${restaurantId}`) || "null");
    if (savedSettings) {
      // Hydrate the selected restaurant's saved preferences when its route changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBusinessSettings(savedSettings);
    }
  }
}, [restaurantId]);
  useEffect(() => {
let active = true;
  const startPendingOrderSound = () => {
    if (pendingOrderSoundTimer.current || !soundEnabled) return;
    pendingOrderSoundTimer.current = setInterval(() => {
      const [orderId] = pendingOrderIds.current;
      if (!orderId) {
        clearInterval(pendingOrderSoundTimer.current);
        pendingOrderSoundTimer.current = null;
        stopAllSounds();
        return;
      }
      playSound('order', `order-${orderId}`);
    }, 1200);
  };

  const loadOrdersFromBackend = async () => {
    const isInitialLoad = !ordersLoadAttemptedRef.current ||
      orderDataRestaurantRef.current !== restaurantId;
    if (isInitialLoad) setOrdersLoading(true);
    else setOrdersRefreshing(true);
    setOrdersError("");
    try {
      const response = await dashboardFetch(
        `${API}/api/orders/${restaurantId}`,
        { headers: authHeaders() }
      );

      const data = await response.json();
      if (!active) return;

      if (!response.ok) {
        throw new Error(
          data.message || 'Failed to load orders'
        );
      }

      const backendOrders = Array.isArray(data)
        ? data
        : Array.isArray(data?.orders)
          ? data.orders
          : null;
      if (!backendOrders) {
        throw new Error("The server returned an invalid orders response.");
      }

      // Check whether orders actually changed
      const sameRestaurant = orderDataRestaurantRef.current === restaurantId;
      const currentOrders = sameRestaurant ? orders : [];
      const currentOrdersJSON =
        JSON.stringify(currentOrders);

      const backendOrdersJSON =
        JSON.stringify(backendOrders);

      const selfService = restaurant?.serviceMode === 'self_service' || restaurant?.service_mode === 'self_service';
      const previousById = new Map(currentOrders.map((order) => [String(order.id), order]));
      backendOrders.forEach((order) => {
        const orderId = String(order.id);
        const previous = previousById.get(orderId);
        if (selfService && order.status === 'pending') {
          pendingOrderIds.current.add(orderId);
          if (!previous || previous.status !== 'pending') {
            sendNotification(
              'New Order Received',
              `Order #${orderId.slice(0, 6).toUpperCase()} from Table ${order.table || '—'} is waiting for acceptance.`,
              'order',
              { orderId }
            );
          }
        } else {
          pendingOrderIds.current.delete(orderId);
        }
      });
      if (pendingOrderIds.current.size > 0) startPendingOrderSound();
      else stopAllSounds();

      if (!sameRestaurant || currentOrdersJSON !== backendOrdersJSON) {
        setOrders(backendOrders);
        orderDataRestaurantRef.current = restaurantId;
      }
      computeStatsRef.current(backendOrders, msgList, tables);

    } catch (error) {
      if (!active) return;
      console.error(
        '❌ Failed to load orders:',
        error
      );
      setOrdersError(error.message || "Could not load orders from the server. Please try again.");
    } finally {
      ordersLoadAttemptedRef.current = true;
      if (active) {
        setOrdersLoading(false);
        setOrdersRefreshing(false);
      }
    }
  };

  refreshOrdersRef.current = loadOrdersFromBackend;
  // Load immediately
  loadOrdersFromBackend();

  // Check every 10 seconds
  const interval = setInterval(
    loadOrdersFromBackend,
    10000
  );

  return () => {
    active = false;
    clearInterval(interval);
    if (refreshOrdersRef.current === loadOrdersFromBackend) {
      refreshOrdersRef.current = null;
    }
  };

}, [API, restaurantId, orders, msgList, tables, restaurant, sendNotification, playSound, stopAllSounds, soundEnabled, dashboardFetch]);

useEffect(() => () => {
  if (pendingOrderSoundTimer.current) clearInterval(pendingOrderSoundTimer.current);
  pendingOrderSoundTimer.current = null;
  pendingOrderIds.current.clear();
  stopAllSounds();
}, [stopAllSounds]);
useEffect(() => {
  const savedPhoto = localStorage.getItem(`profilePhoto-${restaurantId}`);
  if (savedPhoto) {
    setProfilePhoto(savedPhoto);
    setProfilePhotoPreview(savedPhoto);
    setLocalPhoto(savedPhoto);
  }
}, [restaurantId]);
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) {
        setIsSidebarOpen(false);
      } else {
        setIsSidebarOpen(true);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
 
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommandPalette(!showCommandPalette);
      }
      if (e.key === 'Escape') {
        setShowCommandPalette(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCommandPalette]);

    useEffect(() => {
      let active = true;
      const loadReviews = async () => {
        const requestId = ++reviewsRequestIdRef.current;
        const isInitialLoad = reviewsAttemptedRestaurantRef.current !== restaurantId;
        reviewsAttemptedRestaurantRef.current = restaurantId;
        if (isInitialLoad) setMsgLoading(true);
        setMsgError(null);
        try {
          const response = await fetch(`${API}/api/reviews?restaurantId=${encodeURIComponent(restaurantId)}`);
          if (!response.ok) throw new Error(`Reviews could not be loaded (server ${response.status}).`);
          const data = await response.json();
          if (!active || requestId !== reviewsRequestIdRef.current) return;
          if (!Array.isArray(data)) throw new Error("The server returned an invalid reviews response.");
          const reviews = normalizeCustomerReviews(data, restaurantId);
          const summary = summarizeReviews(reviews);
          setMsgList(reviews);
          setMsgRestaurantId(restaurantId);
          setStats((current) => ({
            ...current,
            feedbackCount: summary.reviewCount,
            averageRating: summary.averageRating,
          }));
          setMsgError(null);
        } catch (error) {
          if (!active || requestId !== reviewsRequestIdRef.current) return;
          console.error("Messages error:", error);
          setMsgError("Could not load customer reviews from server.");
        } finally {
          if (active && requestId === reviewsRequestIdRef.current) {
            setMsgLoading(false);
          }
        }
      };
      reviewsRefreshRef.current = loadReviews;
      void loadReviews();
      const interval = setInterval(loadReviews, 10000);
      return () => {
        active = false;
        clearInterval(interval);
        if (reviewsRefreshRef.current === loadReviews) {
          reviewsRefreshRef.current = null;
        }
      };
    }, [restaurantId, API]);
 
  useEffect(() => {
  const link = document.createElement("link");
  link.href = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600;700&display=swap";
  link.rel = "stylesheet";
  document.head.appendChild(link);
  
  const bootstrapLink = document.createElement("link");
  bootstrapLink.rel = "stylesheet";
  bootstrapLink.href = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css";
  document.head.appendChild(bootstrapLink);

  return () => {
    document.head.removeChild(link);
    document.head.removeChild(bootstrapLink);
  };
}, []);

 
  
 function renderDashboard() {
  const forceLoadOrders = () => {
    void refreshOrdersRef.current?.();
  };
   const staffOverview = teamMembers.reduce((summary, member) => {
     const role = String(member.role || "").toLowerCase();
     summary.total += 1;
     if (role.includes("manager")) summary.managers += 1;
     if (role.includes("waiter")) summary.waiters += 1;
     if (role.includes("kitchen")) summary.kitchen += 1;
     return summary;
   }, { total: 0, managers: 0, waiters: 0, kitchen: 0 });

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      
      {/* ===== FORCE LOAD & REVENUE REPORT BUTTONS ===== */}
      <div style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '16px', 
        flexWrap: 'wrap',
        padding: '12px 16px',
        background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
        borderRadius: '8px',
        border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`
      }}>
        <button 
          onClick={forceLoadOrders}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: 'linear-gradient(135deg, #10B981, #059669)',
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-arrow-repeat"></i> {t('load_orders') || 'Load Orders'}
        </button>
        
        <button
          onClick={() => {
            console.log('🔄 Toggling revenue report:', showRevenueReport);
            setShowRevenueReport(!showRevenueReport);
          }}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: `linear-gradient(135deg, ${blue}, ${blueDark})`,
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-calendar3"></i> {showRevenueReport ? (t('hide_revenue_report') || 'Hide Revenue Report') : (t('show_revenue_report') || 'Show Revenue Report')}
        </button>
      </div>
      
      {/* ===== STATS CARDS ===== */}
      <h3 style={{ fontSize: "16px", fontWeight: 600, marginBottom: "16px", color: isDarkMode ? '#F8FAFC' : ink }}>
        <i className="bi bi-speedometer2" style={{ marginRight: "8px" }}></i> {t('performance_overview') || 'Performance Overview'}
      </h3>
      
      <div className="dashboardStatsGrid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "24px" }}>
        <div style={styles.statCard} onClick={() => setActiveView("Finance")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={styles.statLabel}>{t('today_revenue') || 'Today Revenue'}</span>
              <h2 style={{ ...styles.statValue, color: green }}>ETB {stats.todayRevenue?.toFixed(2) || '0.00'}</h2>
              <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                {stats.todayOrders || 0} {t('orders_today') || 'orders today'}
              </span>
            </div>
            <i className="bi bi-cash-coin" style={{ ...styles.statIcon, color: green }}></i>
          </div>
        </div>

        <div style={styles.statCard} onClick={() => setActiveView("Orders")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={styles.statLabel}>{t('today_orders') || 'Today Orders'}</span>
              <h2 style={{ ...styles.statValue, color: blue }}>{stats.todayOrders || 0}</h2>
              <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                {t('total') || 'Total'}: {stats.totalOrders || 0} {t('orders') || 'orders'}
              </span>
            </div>
            <i className="bi bi-cart-check" style={{ ...styles.statIcon, color: blue }}></i>
          </div>
        </div>

        <div style={styles.statCard} onClick={() => setActiveView("Customer Feedback")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={styles.statLabel}>{t('avg_rating') || 'Avg Rating'}</span>
              <h2 style={{ ...styles.statValue, color: '#F59E0B' }}>{currentReviewSummary.averageRating.toFixed(1)} <i className="bi bi-star-fill" style={{ fontSize: "18px", color: '#F59E0B' }}></i></h2>
              <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                {stats.feedbackCount || 0} {t('reviews') || 'reviews'}
              </span>
            </div>
            <i className="bi bi-star-fill" style={{ ...styles.statIcon, color: '#F59E0B' }}></i>
          </div>
        </div>

        <div style={styles.statCard} onClick={() => setActiveView("Tables")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={styles.statLabel}>{t('busy_tables') || 'Busy Tables'}</span>
              <h2 style={{ ...styles.statValue, color: purple }}>{stats.busyTables || 0}</h2>
            </div>
            <i className="bi bi-grid-3x3-gap" style={{ ...styles.statIcon, color: purple }}></i>
          </div>
        </div>
      </div>

      <div className="ownerSummaryGrid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px", marginBottom: "24px" }}>
        <div style={styles.card}>
          <h4 style={styles.cardTitle}>{t('revenue_summary') || 'Revenue Summary'}</h4>
          <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
            <div>{t('weekly_revenue') || 'Last 7 days'}: <strong>ETB {stats.weekRevenue.toFixed(2)}</strong></div>
            <div>{t('monthly_revenue') || 'This month'}: <strong>ETB {stats.monthRevenue.toFixed(2)}</strong></div>
          </div>
        </div>
        <div style={styles.card}>
          <h4 style={styles.cardTitle}>{t('orders') || 'Orders'}</h4>
          <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
            <div>{t('total_orders') || 'Total orders'}: <strong>{stats.totalOrders}</strong></div>
            <div>{t('completed_orders') || 'Completed orders'}: <strong>{stats.completedOrders}</strong></div>
          </div>
        </div>
        <div style={styles.card}>
          <h4 style={styles.cardTitle}>{t('payment_summary') || 'Payment Summary'}</h4>
          <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
            <div>{t('pending_payments') || 'Pending payments'}: <strong>{stats.pendingPaymentCount} · ETB {stats.pendingPaymentAmount.toFixed(2)}</strong></div>
            <div>{t('confirmed_payments') || 'Confirmed payments'}: <strong>{stats.confirmedPaymentCount} · ETB {stats.confirmedPaymentAmount.toFixed(2)}</strong></div>
            <div>{t('goomenu_commission') || 'GooMenu commission'}: <strong>ETB {stats.commissionAmount.toFixed(2)}</strong></div>
            <small style={{ color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('commission_reported_separately') || 'Commission is reported separately from restaurant revenue.'}
            </small>
          </div>
        </div>
        <div style={styles.card}>
          <h4 style={styles.cardTitle}>{t('staff_overview') || 'Staff Overview'}</h4>
          <div style={{ fontSize: "13px", lineHeight: 1.8 }}>
            <div>{t('total_staff') || 'Total staff'}: <strong>{staffOverview.total}</strong></div>
            <div>{t('managers') || 'Managers'}: {staffOverview.managers} · {t('waiters') || 'Waiters'}: {staffOverview.waiters}</div>
            <div>{t('kitchen_staff') || 'Kitchen staff'}: {staffOverview.kitchen}</div>
          </div>
          <button onClick={() => setActiveView("Staff & Payroll")} style={{ marginTop: "10px", color: blue, background: "transparent", border: 0, padding: 0, cursor: "pointer", fontWeight: 600 }}>
            {t('manage_staff') || 'Manage staff'} <i className="bi bi-arrow-right"></i>
          </button>
        </div>
        <div style={styles.card}>
          <h4 style={styles.cardTitle}>{t('menu_management') || 'Menu Management'}</h4>
          <p style={{ fontSize: "13px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('manage_menu_shortcut_description') || 'Update menu items, categories, prices and photos.'}
          </p>
          <button onClick={() => setActiveView("Menu Management")} style={{ marginTop: "4px", color: blue, background: "transparent", border: 0, padding: 0, cursor: "pointer", fontWeight: 600 }}>
            {t('open_menu_management') || 'Open Menu Management'} <i className="bi bi-arrow-right"></i>
          </button>
        </div>
      </div>
      
      {/* ===== REVENUE REPORT TABLE ===== */}
      {showRevenueReport && (
        <div style={styles.card}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '16px'
          }}>
            <h3 style={styles.cardTitle}>
              <i className="bi bi-calendar3" style={{ marginRight: '8px', color: blue }}></i>
              {t('revenue_by_date') || 'Revenue by Date'}
            </h3>
            
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('from') || 'From'}:</label>
                <input
                  type="date"
                  value={reportStartDate}
                  onChange={(e) => setReportStartDate(e.target.value)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                    background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                    color: isDarkMode ? '#F8FAFC' : ink,
                    fontSize: '12px'
                  }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('to') || 'To'}:</label>
                <input
                  type="date"
                  value={reportEndDate}
                  onChange={(e) => setReportEndDate(e.target.value)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                    background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                    color: isDarkMode ? '#F8FAFC' : ink,
                    fontSize: '12px'
                  }}
                />
              </div>
              <button
                onClick={generateRevenueReport}
                style={{
                  padding: '6px 16px',
                  borderRadius: '4px',
                  border: 'none',
                  background: `linear-gradient(135deg, ${green}, ${green}dd)`,
                  color: '#FFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <i className="bi bi-search"></i> {t('generate') || 'Generate'}
              </button>
            </div>
          </div>
          
          {/* DOWNLOAD BUTTONS */}
          {revenueReportData.length > 0 && (
            <div style={{ 
              display: 'flex', 
              gap: '10px', 
              marginBottom: '16px',
              flexWrap: 'wrap',
              padding: '10px',
              background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
              borderRadius: '6px',
              border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0'
            }}>
              <button
                onClick={downloadRevenueReport}
                style={{
                  padding: '6px 16px',
                  borderRadius: '4px',
                  border: 'none',
                  background: `linear-gradient(135deg, #10B981, #059669)`,
                  color: '#FFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <i className="bi bi-file-earmark-excel"></i> {t('download_csv') || 'Download CSV'}
              </button>
              
              <button
                onClick={printRevenueReport}
                style={{
                  padding: '6px 16px',
                  borderRadius: '4px',
                  border: 'none',
                  background: `linear-gradient(135deg, #8B5CF6, #6D28D9)`,
                  color: '#FFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <i className="bi bi-printer"></i> {t('print_pdf') || 'Print / PDF'}
              </button>
              
              <button
                onClick={() => {
                  let text = `Revenue Report\n${reportStartDate} to ${reportEndDate}\n\n`;
                  text += `Date\tDay\tOrders\tRevenue (ETB)\n`;
                  revenueReportData.forEach(day => {
                    text += `${day.date}\t${day.day}\t${day.orders}\t${day.revenue.toFixed(2)}\n`;
                  });
                  const totalOrders = revenueReportData.reduce((sum, d) => sum + d.orders, 0);
                  const totalRevenue = revenueReportData.reduce((sum, d) => sum + d.revenue, 0);
                  text += `\nTOTAL\t\t${totalOrders}\t${totalRevenue.toFixed(2)}`;
                  
                  navigator.clipboard.writeText(text).then(() => {
                    alert('✅ Report copied to clipboard!');
                  }).catch(() => {
                    alert('❌ Failed to copy to clipboard.');
                  });
                }}
                style={{
                  padding: '6px 16px',
                  borderRadius: '4px',
                  border: 'none',
                  background: `linear-gradient(135deg, #3B82F6, #1D4ED8)`,
                  color: '#FFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <i className="bi bi-clipboard"></i> {t('copy') || 'Copy'}
              </button>
            </div>
          )}
          
          {/* TABLE */}
          {revenueReportData.length === 0 ? (
            <div style={{ 
              textAlign: 'center', 
              padding: '30px', 
              color: isDarkMode ? '#94A3B8' : '#64748B' 
            }}>
              <i className="bi bi-calendar" style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}></i>
              <p>{t('select_date_range') || 'Select a date range and click "Generate Report"'}</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>{t('date') || 'Date'}</th>
                    
                    <th style={styles.th}>{t('orders') || 'Orders'}</th>
                    <th style={styles.th}>{t('revenue') || 'Revenue (ETB)'}</th>
                    <th style={styles.th}>{t('items') || 'Items'}</th>
                  </tr>
                </thead>
                <tbody>
                  {revenueReportData.map((day, index) => (
                    <tr key={day.date} style={styles.tr}>
                      <td style={styles.td}>{index + 1}</td>
                      <td style={styles.td}>
                        <span style={{ fontWeight: 500 }}>{day.date}</span>
                      </td>
                      
                      <td style={styles.td}>
                        <span style={{
                          padding: '2px 10px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 600,
                          background: isDarkMode ? 'rgba(59,130,246,0.15)' : 'rgba(59,130,246,0.1)',
                          color: blue
                        }}>
                          {day.orders}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <span style={{
                          fontWeight: 700,
                          color: green,
                          fontSize: '14px'
                        }}>
                          ETB {day.revenue.toFixed(2)}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                          {day.items && day.items.length > 0 ? (
                            day.items.slice(0, 3).join(', ') + (day.items.length > 3 ? ` +${day.items.length - 3} more` : '')
                          ) : (
                            '-'
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ 
                    borderTop: `2px solid ${isDarkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0'}`,
                    fontWeight: 700
                  }}>
                    <td colSpan="3" style={{ ...styles.td, fontWeight: 700 }}>
                      {t('total') || 'TOTAL'}
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700, color: blue }}>
                      {revenueReportData.reduce((sum, d) => sum + d.orders, 0)}
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700, color: green, fontSize: '16px' }}>
                      ETB {revenueReportData.reduce((sum, d) => sum + d.revenue, 0).toFixed(2)}
                    </td>
                    <td style={styles.td}></td>
                  </tr>
                </tfoot>
              </table>
              
              {/* REPORT SUMMARY */}
              <div style={{ 
                marginTop: '16px',
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
                borderRadius: '8px',
                border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`
              }}>
                <div>
                  <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('days_with_orders') || 'Days with orders'}</span>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: isDarkMode ? '#F8FAFC' : ink }}>
                    {revenueReportData.length}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_orders') || 'Total Orders'}</span>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: blue }}>
                    {revenueReportData.reduce((sum, d) => sum + d.orders, 0)}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_revenue') || 'Total Revenue'}</span>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: green }}>
                    ETB {revenueReportData.reduce((sum, d) => sum + d.revenue, 0).toFixed(2)}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('avg_daily_revenue') || 'Average Daily Revenue'}</span>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: purple }}>
                    ETB {(revenueReportData.reduce((sum, d) => sum + d.revenue, 0) / revenueReportData.length).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* ===== CHARTS SECTION ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", marginBottom: "24px" }}>
        {/* Weekly Revenue Trend */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            <i className="bi bi-graph-up" style={{ marginRight: "8px", color: blue }}></i> 
            {t('weekly_revenue_trends') || 'Weekly Revenue Trends'}
          </h3>
          
          {stats.dailyRevenue && stats.dailyRevenue.some(d => d.revenue > 0) ? (
            <div style={{ width: "100%", height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.dailyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#334155' : '#E2E8F0'} />
                  <XAxis dataKey="day" stroke={isDarkMode ? '#94A3B8' : '#94A3B8'} fontSize={12} />
                  <YAxis stroke={isDarkMode ? '#94A3B8' : '#94A3B8'} fontSize={12} tickFormatter={(value) => `ETB ${value}`} />
                  <Tooltip contentStyle={{ background: isDarkMode ? '#1E293B' : '#FFFFFF', border: `1px solid ${isDarkMode ? '#334155' : '#E2E8F0'}`, borderRadius: '8px' }} />
                  <Bar dataKey="revenue" fill={blue} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-bar-chart" style={{ fontSize: "48px", display: "block", marginBottom: "12px", opacity: 0.5 }}></i>
              <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_revenue_data') || 'No revenue data yet'}</p>
              <p style={{ fontSize: "13px" }}>{t('place_orders_to_see_trends') || 'Place orders to see weekly revenue trends'}</p>
            </div>
          )}
        </div>

        {/* Sales by Category */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            <i className="bi bi-pie-chart" style={{ marginRight: "8px", color: '#8B5CF6' }}></i> 
            {t('sales_by_category') || 'Sales by Category'}
          </h3>
          
          {stats.salesByCategory && stats.salesByCategory.some(c => c.value > 0) ? (
            <div style={{ width: "100%", height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.salesByCategory}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={true}
                  >
                    {stats.salesByCategory.map((entry, index) => {
                      const colors = ['#2563EB', '#10B981', '#F59E0B', '#EC4899'];
                      return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                    })}
                  </Pie>
                  <Tooltip contentStyle={{ background: isDarkMode ? '#1E293B' : '#FFFFFF', border: `1px solid ${isDarkMode ? '#334155' : '#E2E8F0'}`, borderRadius: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-pie-chart" style={{ fontSize: "48px", display: "block", marginBottom: "12px", opacity: 0.5 }}></i>
              <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_category_data') || 'No category data yet'}</p>
              <p style={{ fontSize: "13px" }}>{t('orders_with_categories_will_appear') || 'Orders with categories will appear here'}</p>
            </div>
          )}
        </div>
      </div>

      {/* ===== SECOND ROW - BUSIEST TIME & TOP SELLING ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
        {/* Busiest Time */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            <i className="bi bi-clock-history" style={{ marginRight: "8px", color: orange }}></i> 
            {t('busiest_times') || 'Busiest Times'}
          </h3>
          
          {stats.busyHour && stats.busyHour !== "No orders yet" ? (
            <div style={{ padding: "8px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: orange }}>
                    <i className="bi bi-fire" style={{ marginRight: "6px" }}></i>
                    {t('peak_hour') || 'Peak Hour'}
                  </div>
                  <div style={{ fontSize: "28px", fontWeight: 700, color: isDarkMode ? '#F8FAFC' : ink }}>
                    {stats.busyHour}
                  </div>
                </div>
                <div style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B', textAlign: "right" }}>
                  <div>{t('most_orders') || 'Most Orders'}</div>
                  <div style={{ fontWeight: 600, color: orange, fontSize: "20px" }}>
                    {stats.busyHourOrders || 0} {t('orders') || 'orders'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "30px 20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-clock" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
              <p style={{ fontSize: "14px" }}>{t('no_orders_yet_busy') || 'No orders yet'}</p>
              <p style={{ fontSize: "12px" }}>{t('start_taking_orders_to_see_busy_times') || 'Start taking orders to see busiest times'}</p>
            </div>
          )}
        </div>

        {/* Top Selling Items */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>
            <i className="bi bi-trophy" style={{ marginRight: "8px", color: '#F59E0B' }}></i> 
            {t('top_selling_items') || 'Top Selling Items'}
          </h3>
          
          {stats.mostOrdered && stats.mostOrdered.length > 0 ? (
            <div>
              {stats.mostOrdered.map((item, index) => {
                const colors = ['#F59E0B', '#8B5CF6', '#06B6D4', '#10B981', '#EC4899'];
                const maxCount = stats.mostOrdered[0]?.count || 1;
                const percentage = (item.count / maxCount) * 100;
                
                return (
                  <div key={index} style={{ marginBottom: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: colors[index % colors.length], minWidth: "24px" }}>
                          #{index + 1}
                        </span>
                        <span style={{ fontSize: "14px", fontWeight: 500, color: isDarkMode ? '#F8FAFC' : ink }}>
                          {item.name}
                        </span>
                      </div>
                      <span style={{ fontSize: "13px", fontWeight: 600, color: colors[index % colors.length] }}>
                        {item.count} {item.count === 1 ? (t('order') || 'order') : (t('orders') || 'orders')}
                      </span>
                    </div>
                    <div style={{ width: "100%", height: "6px", background: isDarkMode ? '#334155' : '#E2E8F0', borderRadius: "3px", overflow: "hidden" }}>
                      <div style={{ width: `${percentage}%`, height: "100%", background: colors[index % colors.length], borderRadius: "3px", transition: "width 0.5s ease" }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "30px 20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-emoji-frown" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
              <p style={{ fontSize: "14px" }}>{t('no_orders_yet_selling') || 'No orders yet'}</p>
              <p style={{ fontSize: "12px" }}>{t('top_selling_will_appear') || 'Top selling items will appear here once you have orders'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 
 function renderOrders() {
  const ordersToRender = orderDataRestaurantRef.current === restaurantId ? orders : [];
  
  const filteredOrders = ordersToRender.filter(order => {
    if (filterStatus === "All") return true;
    return normalizeOrderStatus(order.status) === normalizeOrderStatus(filterStatus);
  });

  const sortedOrders = [...filteredOrders].sort((a, b) => {
    const timeA = new Date(getOrderCreatedAt(a) || 0).getTime();
    const timeB = new Date(getOrderCreatedAt(b) || 0).getTime();
    if (sortBy === "newest") return timeB - timeA;
    return timeA - timeB;
  });

  const paginatedOrders = sortedOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-receipt" style={{ marginRight: "8px" }}></i> 
          {t('orders')} ({ordersToRender.length})
        </h3>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }}
            onClick={() => void refreshOrdersRef.current?.()}
            disabled={ordersLoading || ordersRefreshing}
          >
            <i className="bi bi-arrow-repeat"></i> {ordersRefreshing ? "Refreshing…" : t('refresh') || 'Refresh'}
          </button>
          <select style={{ ...styles.modalInput, width: "auto", marginBottom: 0, padding: "6px 12px", fontSize: "12px" }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="All">{t('all')}</option>
            {(restaurant?.serviceMode === 'self_service' || restaurant?.service_mode === 'self_service') ? (
              <>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="preparing">Preparing</option>
                <option value="ready_for_collection">Ready for Collection</option>
                <option value="collected">Collected</option>
                <option value="cancelled">Cancelled</option>
              </>
            ) : (
              <>
                <option value="pending">{t('pending')}</option>
                <option value="accepted">Accepted</option>
                <option value="preparing">{t('preparing')}</option>
                <option value="ready">Ready</option>
                <option value="completed">{t('completed')}</option>
                <option value="cancelled">{t('cancelled')}</option>
              </>
            )}
          </select>
          <select style={{ ...styles.modalInput, width: "auto", marginBottom: 0, padding: "6px 12px", fontSize: "12px" }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="newest">{t('newest')}</option>
            <option value="oldest">{t('oldest')}</option>
          </select>
        </div>
      </div>

      {ordersError && <p role="alert" style={{ color: red, margin: "0 0 12px" }}>{ordersError}</p>}

      {ordersLoading ? (
        <p role="status" style={{ padding: "24px", textAlign: "center" }}>Loading customer orders…</p>
      ) : ordersError && ordersToRender.length === 0 ? null : ordersToRender.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-inbox" style={{ fontSize: "48px", display: "block", marginBottom: "12px", opacity: 0.5 }}></i>
          <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_orders_yet') || 'No orders yet'}</p>
          <p style={{ fontSize: "13px" }}>{t('orders_will_appear_here') || 'Orders placed by customers will appear here'}</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <p role="status" style={{ padding: "24px", textAlign: "center" }}>No orders match the selected status.</p>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>{t('order_id')}</th>
                <th style={styles.th}>{t('item')}</th>
                <th style={styles.th}>{t('table')}</th>
                <th style={styles.th}>{t('price')}</th>
                <th style={styles.th}>Payment</th>
                <th style={styles.th}>{t('status')}</th>
                <th style={styles.th}>{t('time')}</th>
                <th style={styles.th}>{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map((order) => {
                const orderItems = Array.isArray(order.items) && order.items.length > 0
                  ? order.items
                  : order.foodName
                    ? [{ name: order.foodName, quantity: order.quantity || 1, price: order.price }]
                    : [];
                const orderTotal = Number(order.total ?? order.totalPrice ?? order.price ??
                  orderItems.reduce((sum, item) => {
                    const quantity = Number(item.quantity ?? item.qty ?? 1);
                    return sum + Number(item.lineTotal ?? Number(item.unitPrice ?? item.price ?? 0) * quantity);
                  }, 0));
                const paymentStatus = order.paymentStatus ?? order.payment_status ?? order.payment?.status;
                const paymentMethod = order.payment?.method || order.paymentMethod || "—";
                const createdAt = getOrderCreatedAt(order);
                const createdAtTime = createdAt ? new Date(createdAt) : null;
                const currentStatus = normalizeOrderStatus(order.status);
                const selfServiceNextStatus = ({
                  pending: "accepted",
                  accepted: "preparing",
                  preparing: "ready_for_collection",
                  ready_for_collection: "collected",
                })[currentStatus];
                const selfServiceNextLabel = ({
                  pending: "Accept Order",
                  accepted: "Start Preparing",
                  preparing: "Ready for Collection",
                  ready_for_collection: "Mark Collected",
                })[currentStatus];
                const standardNextStatuses = ({
                  pending: ["accepted", "cancelled"],
                  accepted: ["preparing", "cancelled"],
                  preparing: ["ready"],
                  ready: ["completed"],
                })[currentStatus] || [];
                return (
                  <tr key={order.id} style={styles.tr}>
                    <td style={styles.td}><span style={{ fontWeight: 600, fontSize: "11px" }}>{order.id}</span></td>
                    <td style={styles.td}>
                      {orderItems.length > 0 ? orderItems.map((item, index) => {
                        const quantity = Number(item.quantity ?? item.qty ?? 1);
                        const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
                        const lineTotal = Number(item.lineTotal ?? unitPrice * quantity);
                        return (
                          <div key={`${item.id || item.name || "item"}-${index}`} style={{ marginBottom: 4 }}>
                            <div>{item.name || "Menu item"} × {quantity}</div>
                            <small>ETB {unitPrice.toFixed(2)} each · ETB {lineTotal.toFixed(2)}</small>
                          </div>
                        );
                      }) : "No item details"}
                    </td>
                    <td style={styles.td}>{order.table || "Takeaway"}</td>
                    <td style={styles.td}>ETB {Number.isFinite(orderTotal) ? orderTotal.toFixed(2) : "0.00"}</td>
                    <td style={styles.td}>
                      <div>{String(paymentMethod).replaceAll("_", " ")}</div>
                      <small>{paymentStatus || "pending"} · {order.payment?.currency || "ETB"} {Number(order.payment?.amount ?? orderTotal).toFixed(2)}</small>
                      {order.payment?.commission && (
                        <small style={{ display: "block" }}>
                          GooMenu commission {order.payment.commission.status}: ETB {Number(order.payment.commission.netAmount ?? order.payment.commission.amount).toFixed(2)}
                        </small>
                      )}
                    </td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusBadge,
                        ...(currentStatus === "pending" ? styles.statusPending : {}),
                        ...(currentStatus === "completed" || currentStatus === "collected" ? styles.statusCompleted : {}),
                        ...(currentStatus === "preparing" ? styles.statusPreparing : {}),
                        ...(currentStatus === "cancelled" ? styles.statusCancelled : {}),
                      }}>
                        {t(currentStatus)}
                      </span>
                    </td>
                    <td style={styles.td}>
                      {createdAtTime && Number.isFinite(createdAtTime.getTime())
                        ? createdAtTime.toLocaleString()
                        : "—"}
                    </td>
                    <td style={styles.td}>
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        {!isAdmin && order.payment?.method === "cash" && order.payment?.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => void confirmCashPayment(order)}
                            style={{ border: 0, borderRadius: 6, padding: "6px 9px", color: "#fff", background: green, cursor: "pointer", fontSize: 11, fontWeight: 700 }}
                            aria-label={`Confirm cash payment for order ${order.id}`}
                          >
                            Mark Paid
                          </button>
                        )}
                        {(restaurant?.serviceMode === "self_service" || restaurant?.service_mode === "self_service") ? (
                          <>
                            {selfServiceNextStatus && (
                              <button
                                type="button"
                                disabled={ordersRefreshing}
                                style={{ padding: "4px 8px", borderRadius: "4px", border: "none", background: blue, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                                onClick={() => updateOrderStatus(order.id, selfServiceNextStatus)}
                              >
                                {selfServiceNextLabel}
                              </button>
                            )}
                            {["pending", "accepted"].includes(currentStatus) && (
                              <button
                                type="button"
                                disabled={ordersRefreshing}
                                style={{ padding: "4px 8px", borderRadius: "4px", border: "none", background: red, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                                onClick={() => updateOrderStatus(order.id, "cancelled")}
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        ) : (
                          <select
                            style={{ padding: "2px 6px", borderRadius: "4px", border: isDarkMode ? "1px solid rgba(255,255,255,0.1)" : "1px solid #E2E8F0", background: "transparent", color: isDarkMode ? "#F8FAFC" : ink, fontSize: "10px" }}
                            value={currentStatus}
                            disabled={ordersRefreshing}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                          >
                            <option value={currentStatus}>{t(currentStatus) || currentStatus.replaceAll("_", " ")}</option>
                            {standardNextStatuses.map((status) => (
                              <option key={status} value={status}>{t(status) || status.replaceAll("_", " ")}</option>
                            ))}
                          </select>
                        )}
                        <button
                          style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: red, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                          onClick={() => deleteOrder(order.id)}
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {ordersToRender.length > itemsPerPage && (
        <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginTop: "16px" }}>
          <button 
            style={{ padding: "4px 12px", borderRadius: "4px", border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #E2E8F0', background: "transparent", cursor: "pointer", fontSize: "12px" }}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            {t('previous')}
          </button>
          <span style={{ fontSize: "12px", display: "flex", alignItems: "center", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('page')} {currentPage} {t('of')} {Math.ceil(ordersToRender.length / itemsPerPage)}
          </span>
          <button 
            style={{ padding: "4px 12px", borderRadius: "4px", border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #E2E8F0', background: "transparent", cursor: "pointer", fontSize: "12px" }}
            onClick={() => setCurrentPage(p => Math.min(Math.ceil(ordersToRender.length / itemsPerPage), p + 1))}
            disabled={currentPage === Math.ceil(ordersToRender.length / itemsPerPage)}
          >
            {t('next')}
          </button>
        </div>
      )}
    </div>
  );
}
  function renderAddFoodModal() {
  if (!showAddFood) return null;
  return (
    <div style={styles.modalOverlay} onClick={() => setShowAddFood(false)}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}><i className="bi bi-plus-circle"></i> {t('add_menu_item')}</h3>
          <button style={styles.modalClose} onClick={() => setShowAddFood(false)}>✕</button>
        </div>
        <input 
          style={styles.modalInput} 
          placeholder={t('food_name') + " *"} 
          value={food.name} 
          onChange={(e) => setFood({ ...food, name: e.target.value })} 
        />
        <input 
          style={styles.modalInput} 
          placeholder={t('price') + " (ETB) *"} 
          value={food.price} 
          onChange={(e) => setFood({ ...food, price: e.target.value })} 
        />
        <select 
          style={styles.modalInput} 
          value={food.category} 
          onChange={(e) => setFood({ ...food, category: e.target.value })} 
        >
          <option value="">{t('uncategorized') || 'Uncategorized'}</option>
          {collectMenuCategories(menuCategories, foods)
            .filter((category) => category !== ALL_MENU_CATEGORIES && category !== UNCATEGORIZED_MENU_CATEGORY)
            .map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
        <textarea 
          style={{ ...styles.modalInput, minHeight: "60px", resize: "vertical" }} 
          placeholder={t('description')} 
          value={food.description} 
          onChange={(e) => setFood({ ...food, description: e.target.value })} 
          rows={2} 
        />
        <input
          style={styles.modalInput}
          type="url"
          placeholder="Photo URL (optional)"
          value={food.image}
          onChange={(e) => setFood({ ...food, image: e.target.value })}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 8, margin: "10px 0", color: "#5B3824" }}>
          <input type="checkbox" checked={food.recommended === true} onChange={(e) => setFood({ ...food, recommended: e.target.checked })} />
          Feature in “Recommended for you”
        </label>
        <div style={styles.modalActions}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} 
            onClick={() => setShowAddFood(false)}
          >
            {t('cancel')}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} 
            onClick={handleAddFood}
          >
            {t('add_item')}
          </button>
        </div>
      </div>
    </div>
  );
}
 
 function renderAddStaffModal() {
  if (!showAddStaff) return null;
  return (
    <div style={styles.modalOverlay} onClick={() => setShowAddStaff(false)}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}>
            <i className="bi bi-person-plus"></i> {t('add_staff_member') || 'Add Staff Member'}
          </h3>
          <button style={styles.modalClose} onClick={() => setShowAddStaff(false)}>✕</button>
        </div>
        
        {/* ===== NAME ===== */}
        <input 
          style={styles.modalInput} 
          placeholder={(t('full_name') || 'Full Name') + ' *'} 
          value={newStaff.name} 
          onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} 
        />
        
        {/* ===== ROLE ===== */}
        <input 
          style={styles.modalInput} 
          placeholder={(t('role_placeholder') || 'Role * (e.g. Waiter, Cashier, Chef)')} 
          value={newStaff.role} 
          onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })} 
        />
        
        {/* ===== DAILY RATE ===== */}
        <div style={{ position: "relative" }}>
          <input 
            style={{ 
              ...styles.modalInput, 
              border: `2px solid ${newStaff.dailyRate ? '#10B981' : '#E2E8F0'}`,
              paddingLeft: "40px",
              fontSize: "16px",
              fontWeight: 600
            }} 
            placeholder={(t('daily_rate') || 'Daily Rate') + ' (ETB) *'} 
            type="number"
            step="0.01"
            min="0"
            value={newStaff.dailyRate} 
            onChange={(e) => {
              const dailyRate = e.target.value;
              const monthlySalary = dailyRate ? parseFloat(dailyRate) * 30 : 0;
              setNewStaff({ 
                ...newStaff, 
                dailyRate: dailyRate,
                monthlySalary: monthlySalary.toString()
              });
            }} 
          />
          <span style={{ 
            position: "absolute", 
            left: "12px", 
            top: "50%", 
            transform: "translateY(-50%)",
            fontSize: "14px",
            fontWeight: 700,
            color: '#D4AF7A'
          }}>
            ETB
          </span>
        </div>
        
        {/* ===== AUTO-CALCULATED MONTHLY SALARY (30 DAYS) ===== */}
        {newStaff.dailyRate && parseFloat(newStaff.dailyRate) > 0 && (
          <div style={{
            padding: "8px 14px",
            borderRadius: "6px",
            marginBottom: "10px",
            background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
            border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`,
            fontSize: "12px",
            display: "flex",
            justifyContent: "space-between"
          }}>
            <span style={{ color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-info-circle"></i> {t('monthly_salary_30_days') || 'Monthly Salary (30 days)'}:
            </span>
            <span style={{ fontWeight: 700, color: green }}>
              ETB {(parseFloat(newStaff.dailyRate) * 30).toFixed(2)}
            </span>
          </div>
        )}
        
        {/* ===== PHONE NUMBER ===== */}
        <input 
          style={styles.modalInput} 
          placeholder={t('phone_number') || 'Phone Number'} 
          value={newStaff.phone} 
          onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })} 
        />
        
        {/* ===== STAFF PIN ===== */}
        <input 
          style={styles.modalInput} 
          placeholder="Staff PIN (6–12 digits)" 
          maxLength="12" 
          value={newStaff.pin} 
          onChange={(e) => setNewStaff({ ...newStaff, pin: e.target.value.replace(/\D/g, '').slice(0, 12) })} 
        />
        
        {/* ===== INFO BOX ===== */}
        <div style={{ 
          padding: "8px 12px", 
          borderRadius: "6px", 
          marginBottom: "10px",
          background: isDarkMode ? 'rgba(251,191,36,0.08)' : '#FEF3C7',
          border: `1px solid ${isDarkMode ? 'rgba(251,191,36,0.2)' : '#FCD34D'}`,
          fontSize: "11px",
          color: isDarkMode ? '#94A3B8' : '#64748B'
        }}>
          <i className="bi bi-info-circle"></i> 
          <strong>{t('how_it_works') || 'How it works'}:</strong> {t('pay_formula_note') || 'Pay = Daily Rate × Days Present (based on check-ins)'}
        </div>
        
        {/* ===== BUTTONS ===== */}
        <div style={styles.modalActions}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} 
            onClick={() => setShowAddStaff(false)}
          >
            {t('cancel') || 'Cancel'}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} 
            onClick={handleAddStaff}
          >
            <i className="bi bi-check2"></i> {t('add_staff') || 'Add Staff'}
          </button>
        </div>
      </div>
    </div>
  );
}
function renderKitchen() {
  return (
    <div style={{
      padding: "28px",
      borderRadius: "16px",
      background: isDarkMode ? "rgba(255,255,255,0.04)" : "#FFFFFF",
      border: isDarkMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid #E8DFD8",
      textAlign: "center",
    }}>
      <i className="bi bi-egg-fried" style={{ fontSize: "34px", color: gold }}></i>
      <h3 style={{ margin: "12px 0 6px", color: isDarkMode ? "#F8FAFC" : ink }}>Kitchen Dashboard</h3>
      <p style={{ margin: "0 auto 18px", maxWidth: "520px", color: isDarkMode ? "#CBD5E1" : "#64748B" }}>
        Food preparation is managed in the separate kitchen workspace so chefs can focus on active orders.
      </p>
      <button
        type="button"
        onClick={() => navigate(`/kitchen/${restaurantId}`)}
        style={{ padding: "11px 18px", border: 0, borderRadius: "9px", background: gold, color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
      >
        Open Kitchen Dashboard
      </button>
    </div>
  );
}
 function renderTables() {
  return (
     <>
     <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-grid-3x3-gap-fill" style={{ marginRight: "8px", color: blue }}></i> 
          {t('tables')} ({tables.length})
        </h3>
        <div style={{ display: "flex", gap: "8px" }}>
          <button style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }} onClick={() => {
            const tableNumber = nextTableNumber(tables);
            setNewTable({ name: `Table ${tableNumber}`, table_number: tableNumber, capacity: 4 });
            setShowAddTable(true);
          }}>
            <i className="bi bi-plus-lg"></i> {t('add_table')}
          </button>
          <button 
            onClick={confirmDeleteAllTables}
            style={{
              padding: "6px 14px",
              borderRadius: "8px",
              border: "none",
              background: "#EF4444",
              color: "#FFF",
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px"
            }}
          > <i className="bi bi-trash"></i> {t('delete_all') || 'Delete All'}
          </button>
        </div>
      </div>

      {tablesLoadError && (
        <div role="alert" style={{ marginBottom: 16, color: red, fontSize: 13 }}>
          {tablesLoadError}{" "}
          <button
            type="button"
            onClick={() => setTablesReloadCount((current) => current + 1)}
            style={{ color: blue, background: "none", border: 0, textDecoration: "underline", cursor: "pointer" }}
          >
            {t('retry') || "Retry"}
          </button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "12px" }}>
        {tables.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px", gridColumn: "1 / -1", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-table" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
            {t('no_tables_configured')}
          </div>
        ) : (
          tables.map(table => {
            const tableNumber = getTableNumber(table);
            return (
              <div key={table.id} style={{ 
                padding: "16px", 
                borderRadius: "10px", 
                textAlign: "center",
                background: table.status === 'Occupied' ? (isDarkMode ? 'rgba(239,68,68,0.12)' : '#FEE2E2') : 
                           table.status === 'Reserved' ? (isDarkMode ? 'rgba(251,191,36,0.12)' : '#FEF3C7') : 
                           (isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC'),
                border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
                transition: "all 0.2s"
              }}>
                <div style={{ fontSize: "20px", fontWeight: 700 }}>{table.name}</div>
                <div style={{ margin: "10px auto", width: "fit-content", padding: 6, background: "#FFFFFF", borderRadius: 6 }}>
                  <QRCodeCanvas value={publicMenuUrl(restaurantId, table.id)} size={96} level="H" includeMargin />
                </div>
                <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B', margin: "4px 0" }}>{t('capacity')}: {table.capacity}</div>
                <div style={{ 
                  display: "inline-block", padding: "2px 10px", borderRadius: "12px", fontSize: "10px", fontWeight: 600,
                  background: table.status === 'Occupied' ? '#EF4444' : 
                             table.status === 'Reserved' ? '#F59E0B' : '#10B981',
                  color: "#FFF",
                  marginTop: "4px"
                }}>
                  {t(table.status?.toLowerCase() || 'available')}
                </div>
                <div style={{ display: "flex", gap: "4px", justifyContent: "center", marginTop: "8px", flexWrap: "wrap" }}>
                  <select 
                    style={{ padding: "2px 6px", borderRadius: "4px", border: isDarkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #E2E8F0', background: "transparent", color: isDarkMode ? '#F8FAFC' : ink, fontSize: "10px" }}
                    value={table.status || 'Available'}
                    onChange={(e) => updateTableStatus(table.id, e.target.value)}
                  >
                    <option value="Available">{t('available')}</option>
                    <option value="Occupied">{t('occupied')}</option>
                    <option value="Reserved">{t('reserved')}</option>
                  </select>
                  
                  <button 
                    style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: orange, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                    onClick={() => {
                      sendWaiterCall(tableNumber, `Call from ${table.name}`);
                      addNotification('system', `📞 ${t('call_sent_to_waiter')} ${table.name}`);
                    }}
                  >
                    <i className="bi bi-bell"></i> {t('call_waiter')}
                  </button>
                  
                  <button 
                    style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: red, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                    onClick={() => deleteTable(table.id)}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
    {showAddTable && (
      <div style={styles.modalOverlay} onClick={() => setShowAddTable(false)}>
        <form
          style={styles.modal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-table-title"
          onClick={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault();
            addTable();
          }}
        >
          <div style={styles.modalHeader}>
            <h3 id="add-table-title" style={styles.modalTitle}>{t('add_table')}</h3>
            <button type="button" style={styles.modalClose} onClick={() => setShowAddTable(false)} aria-label={t('cancel')}>×</button>
          </div>
          <label style={{ display: "block", marginBottom: 8 }}>{t('table_name') || "Table name"}</label>
          <input
            style={styles.modalInput}
            autoFocus
            value={newTable.name}
            onChange={(event) => setNewTable((current) => ({ ...current, name: event.target.value }))}
            required
            maxLength={80}
          />
          <label style={{ display: "block", margin: "12px 0 8px" }}>{t('table_number') || "Table number"}</label>
          <input
            style={styles.modalInput}
            type="number"
            min="1"
            max="99999"
            step="1"
            value={newTable.table_number}
            onChange={(event) => {
              const table_number = event.target.value;
              setNewTable((current) => ({
                ...current,
                table_number,
                name: /^Table\s+\d+$/i.test(current.name) ? `Table ${table_number}` : current.name,
              }));
            }}
            required
          />
          <label style={{ display: "block", margin: "12px 0 8px" }}>{t('capacity')}</label>
          <input
            style={styles.modalInput}
            type="number"
            min="1"
            step="1"
            value={newTable.capacity}
            onChange={(event) => setNewTable((current) => ({ ...current, capacity: event.target.value }))}
            required
          />
          <div style={styles.modalActions}>
            <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} onClick={() => setShowAddTable(false)}>{t('cancel')}</button>
            <button type="submit" style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }}>{t('add_table')}</button>
          </div>
        </form>
      </div>
    )}
    </>
  );
}
 function renderStaffPayroll() {
  const displayStaff = teamMembers;

  return (
    <div style={styles.card}>
      {/* ===== HEADER ===== */}
      <div style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        marginBottom: "16px", 
        flexWrap: "wrap", 
        gap: "10px" 
      }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-people-fill" style={{ marginRight: "8px" }}></i> 
          {t('staff') || 'Staff'} ({displayStaff.length})
        </h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }} 
            onClick={() => setShowAddStaff(true)}
          >
            <i className="bi bi-person-plus"></i> {t('add_staff') || 'Add Staff'}
          </button>
          <button 
            onClick={async () => {
              const staff = await refreshStaffMembers();
              if (staff) addNotification('system', `🔄 ${t('reloaded_staff') || 'Reloaded'} ${staff.length} ${t('staff_members') || 'staff members'}`);
            }}
            style={{
              padding: "6px 14px",
              borderRadius: "8px",
              border: "none",
              background: '#3B82F6',
              color: "#FFF",
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <i className="bi bi-arrow-repeat"></i> {t('refresh') || 'Refresh'}
          </button>
        </div>
      </div>

      {/* ===== FORCE LOAD STAFF BUTTONS ===== */}
      <div style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '16px', 
        flexWrap: 'wrap',
        padding: '12px 16px',
        background: isDarkMode ? 'rgba(59,130,246,0.08)' : '#EFF4FF',
        borderRadius: '8px',
        border: `1px solid ${isDarkMode ? 'rgba(59,130,246,0.2)' : '#BFDBFE'}`
      }}>
        <button 
          onClick={async () => {
            const staff = await refreshStaffMembers();
            if (staff) {
              addNotification('system', `✅ ${t('loaded_staff') || 'Loaded'} ${staff.length} ${t('staff_members') || 'staff members'}`);
              alert(`✅ ${t('loaded_staff') || 'Loaded'} ${staff.length} ${t('staff_members') || 'staff members'}!`);
            }
          }}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-arrow-repeat"></i> {t('force_load_staff') || 'Force Load Staff'}
        </button>
        
        <button 
          onClick={async () => {
            const existing = teamMembers;
            if (existing.length > 0) {
              alert(`⚠️ ${t('already_have_staff') || 'You already have'} ${existing.length} ${t('staff_members') || 'staff members'}.`);
              return;
            }

            const sampleStaff = [
              { 
                id: `EMP-${Date.now()}-1`, 
                name: "John Doe", 
                role: "Waiter", 
                phone: "+251 912 345 678",
                dailyRate: 150,
                monthlySalary: 4500,
                status: "Active",
                joinDate: new Date().toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
              },
              { 
                id: `EMP-${Date.now()}-2`, 
                name: "Jane Smith", 
                role: "Cashier", 
                phone: "+251 911 234 567",
                dailyRate: 200,
                monthlySalary: 6000,
                status: "Active",
                joinDate: new Date().toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
              },
              { 
                id: `EMP-${Date.now()}-3`, 
                name: "Mike Johnson", 
                role: "Chef", 
                phone: "+251 913 456 789",
                dailyRate: 250,
                monthlySalary: 7500,
                status: "Active",
                joinDate: new Date().toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
              }
            ];
            const created = [];
            try {
              for (const member of sampleStaff) {
                const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
                const response = await dashboardFetch(`${API}/api/staff/${encodeURIComponent(restaurantId)}`, {
                  method: 'POST',
                  headers: authHeaders({ 'Content-Type': 'application/json' }),
                  body: JSON.stringify({ member: { ...member, pin } }),
                });
                const data = await response.json();
                if (!response.ok || !data.success) throw new Error(data.message || `Could not create ${member.name}.`);
                created.push({ ...member, ...(data.member || {}) });
                member.generatedPin = pin;
              }
              setTeamMembers((current) => [...current, ...created]);
              addNotification('system', `✅ ${t('added_sample_staff') || 'Added'} ${created.length} ${t('sample_staff_members') || 'sample staff members'}`);
              alert(`✅ Added ${created.length} sample staff members.\n\n${sampleStaff.map((member) => `${member.name}: PIN ${member.generatedPin}`).join('\n')}\n\nStore these PINs securely; they cannot be retrieved later.`);
            } catch (error) {
              await refreshStaffMembers();
              alert(error.message || 'Could not add sample staff.');
            }
          }}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: 'linear-gradient(135deg, #10B981, #059669)',
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-plus-circle"></i> {t('add_sample_staff') || 'Add Sample Staff'}
        </button>
        
        <button 
          onClick={async () => {
            if (!confirm(t('confirm_delete_all_staff') || '⚠️ Delete ALL staff members? This cannot be undone!')) return;
            try {
              for (const member of teamMembers) {
                const response = await dashboardFetch(`${API}/api/staff/${encodeURIComponent(restaurantId)}/${encodeURIComponent(member.id)}`, {
                  method: 'DELETE',
                  headers: authHeaders(),
                });
                const data = await response.json();
                if (!response.ok || !data.success) throw new Error(data.message || `Could not remove ${member.name}.`);
              }
              setTeamMembers([]);
              addNotification('system', `🗑️ ${t('all_staff_deleted') || 'All staff deleted'}`);
              alert(`🗑️ ${t('all_staff_deleted') || 'All staff members deleted!'}`);
            } catch (error) {
              await refreshStaffMembers();
              alert(error.message || 'Could not remove all staff.');
            }
          }}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: '#EF4444',
            color: '#FFF',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="bi bi-trash"></i> {t('delete_all_staff') || 'Delete All Staff'}
        </button>
      </div>

      {/* ===== STAFF TABLE ===== */}
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>{t('name') || 'Name'}</th>
              <th style={styles.th}>{t('role') || 'Role'}</th>
              <th style={styles.th}>{t('daily_rate') || 'Daily Rate'}</th>
              <th style={styles.th}>{t('monthly') || 'Monthly'}</th>
              <th style={styles.th}>{t('status') || 'Status'}</th>
              <th style={styles.th}>{t('actions') || 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {displayStaff.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                  <i className="bi bi-people" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
                  {t('no_staff_yet') || 'No staff members yet'}
                  <div style={{ marginTop: "12px" }}>
                    <button 
                      onClick={() => setShowAddStaff(true)} 
                      style={{ 
                        padding: "8px 20px", 
                        borderRadius: "6px", 
                        border: "none", 
                        background: blue, 
                        color: "#FFF", 
                        cursor: "pointer" 
                      }}
                    >
                      <i className="bi bi-person-plus"></i> {t('add_staff') || 'Add Staff'}
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              displayStaff.map(member => (
                <tr key={member.id} style={styles.tr}>
                  <td style={styles.td}>
                    <span style={{ fontWeight: 500 }}>{member.name}</span>
                    {member.phone && (
                      <span style={{ fontSize: "10px", color: isDarkMode ? '#94A3B8' : '#64748B', display: "block" }}>
                        📞 {member.phone}
                      </span>
                    )}
                  </td>
                  <td style={styles.td}>{member.role}</td>
                  <td style={styles.td}>
                    <span style={{ fontWeight: 600, color: ember }}>
                      ETB {member.dailyRate?.toFixed(2) || '0.00'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={{ color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                      ETB {member.monthlySalary?.toFixed(2) || '0.00'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={{
                      ...styles.statusBadge,
                      background: member.status === 'Present' ? (isDarkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5') : (isDarkMode ? 'rgba(239,68,68,0.2)' : '#FEE2E2'),
                      color: member.status === 'Present' ? '#10B981' : '#EF4444'
                    }}>
                      {member.status === 'Present' ? (t('present') || 'Present') : (t('absent') || 'Absent')}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      <button 
                        style={{ 
                          padding: "2px 8px", 
                          borderRadius: "4px", 
                          border: "none", 
                          background: member.status === 'Present' ? '#EF4444' : '#10B981', 
                          color: "#FFF", 
                          fontSize: "10px", 
                          cursor: "pointer" 
                        }}
                        onClick={() => toggleStaffStatus(member.id)}
                      >
                        {member.status === 'Present' ? (t('mark_absent') || 'Absent') : (t('mark_present') || 'Present')}
                      </button>
                      <button 
                        style={{ 
                          padding: "2px 8px", 
                          borderRadius: "4px", 
                          border: "none", 
                          background: '#8B5CF6', 
                          color: "#FFF", 
                          fontSize: "10px", 
                          cursor: "pointer" 
                        }}
                        onClick={() => startEditStaff(member)}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button 
                        style={{ 
                          padding: "2px 8px", 
                          borderRadius: "4px", 
                          border: "none", 
                          background: red, 
                          color: "#FFF", 
                          fontSize: "10px", 
                          cursor: "pointer" 
                        }}
                        onClick={() => removeStaffMember(member.id)}
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ===== EDIT STAFF MODAL ===== */}
      {editingStaffId !== null && (
        <div style={styles.modalOverlay} onClick={() => setEditingStaffId(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                <i className="bi bi-pencil" style={{ color: blue }}></i> 
                {t('edit_staff') || 'Edit Staff'}
              </h3>
              <button style={styles.modalClose} onClick={() => setEditingStaffId(null)}>✕</button>
            </div>
            
            <input 
              style={styles.modalInput} 
              placeholder={(t('full_name') || 'Full Name') + ' *'} 
              value={editStaffData.name} 
              onChange={(e) => setEditStaffData({ ...editStaffData, name: e.target.value })} 
            />
            <input 
              style={styles.modalInput} 
              placeholder={(t('role') || 'Role') + ' *'} 
              value={editStaffData.role} 
              onChange={(e) => setEditStaffData({ ...editStaffData, role: e.target.value })} 
            />
            
            <div style={{ position: "relative" }}>
              <input 
                style={{ 
                  ...styles.modalInput, 
                  border: `2px solid ${editStaffData.dailyRate ? '#10B981' : '#E2E8F0'}`,
                  paddingLeft: "40px",
                  fontSize: "16px",
                  fontWeight: 600
                }} 
                placeholder={(t('daily_rate') || 'Daily Rate') + ' (ETB) *'} 
                type="number"
                step="0.01"
                min="0"
                value={editStaffData.dailyRate} 
                onChange={(e) => {
                  const dailyRate = e.target.value;
                  const monthlySalary = dailyRate ? parseFloat(dailyRate) * 30 : 0;
                  setEditStaffData({ 
                    ...editStaffData, 
                    dailyRate: dailyRate,
                    monthlySalary: monthlySalary.toString()
                  });
                }} 
              />
              <span style={{ 
                position: "absolute", 
                left: "12px", 
                top: "50%", 
                transform: "translateY(-50%)",
                fontSize: "14px",
                fontWeight: 700,
                color: '#D4AF7A'
              }}>
                ETB
              </span>
            </div>
            
            {editStaffData.dailyRate && parseFloat(editStaffData.dailyRate) > 0 && (
              <div style={{
                padding: "8px 14px",
                borderRadius: "6px",
                marginBottom: "10px",
                background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
                border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`,
                fontSize: "12px",
                display: "flex",
                justifyContent: "space-between"
              }}>
                <span style={{ color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                  <i className="bi bi-info-circle"></i> {t('monthly_salary_30_days') || 'Monthly Salary (30 days)'}:
                </span>
                <span style={{ fontWeight: 700, color: green }}>
                  ETB {(parseFloat(editStaffData.dailyRate) * 30).toFixed(2)}
                </span>
              </div>
            )}
            
            <input 
              style={styles.modalInput} 
              placeholder={t('phone_number') || 'Phone Number'} 
              value={editStaffData.phone} 
              onChange={(e) => setEditStaffData({ ...editStaffData, phone: e.target.value })} 
            />
            <input 
              style={styles.modalInput} 
              placeholder="New staff PIN (6–12 digits; leave blank to keep current)" 
              maxLength="12" 
              value={editStaffData.pin} 
              onChange={(e) => setEditStaffData({ ...editStaffData, pin: e.target.value.replace(/\D/g, '').slice(0, 12) })} 
            />
            
            <div style={{ 
              padding: "8px 12px", 
              borderRadius: "6px", 
              marginBottom: "10px",
              background: isDarkMode ? 'rgba(251,191,36,0.08)' : '#FEF3C7',
              border: `1px solid ${isDarkMode ? 'rgba(251,191,36,0.2)' : '#FCD34D'}`,
              fontSize: "11px",
              color: isDarkMode ? '#94A3B8' : '#64748B'
            }}>
              <i className="bi bi-info-circle"></i> 
              <strong>{t('how_it_works') || 'How it works'}:</strong> {t('pay_formula_note') || 'Pay = Daily Rate × Days Present (based on check-ins)'}
            </div>
            
            <div style={styles.modalActions}>
              <button 
                style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} 
                onClick={() => setEditingStaffId(null)}
              >
                {t('cancel') || 'Cancel'}
              </button>
              <button 
                style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} 
                onClick={() => saveStaffEdit(editingStaffId)}
              >
                <i className="bi bi-check2"></i> {t('save') || 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== STAFF COUNT FOOTER ===== */}
      <div style={{
        marginTop: "12px",
        paddingTop: "12px",
        borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
        display: "flex",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "8px"
      }}>
        <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <strong>{t('total') || 'Total'}:</strong> {displayStaff.length} {t('staff') || 'staff'}
          <span style={{ marginLeft: "8px" }}>
            • <strong>{t('present') || 'Present'}:</strong> {displayStaff.filter(s => s.status === 'Present').length}
          </span>
          <span style={{ marginLeft: "8px" }}>
            • <strong>{t('absent') || 'Absent'}:</strong> {displayStaff.filter(s => s.status === 'Absent').length}
          </span>
        </span>
        <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-info-circle"></i> {t('pay_formula_note') || 'Daily Rate × Days Present = Pay'}
        </span>
      </div>
    </div>
  );
}
 const updateReviewState = (reviews) => {
  const summary = summarizeReviews(reviews);
  setMsgList(reviews);
  setMsgRestaurantId(restaurantId);
  setStats((current) => ({
    ...current,
    feedbackCount: summary.reviewCount,
    averageRating: summary.averageRating,
  }));
};

const deleteCustomerReview = async (reviewId, customerName) => {
  if (!window.confirm(`${t('confirm_delete_review') || 'Are you sure you want to delete the review from'} ${customerName}?`)) return;
  setReviewActionLoading(true);
  setMsgError(null);
  try {
    const response = await dashboardFetch(
      `${API}/api/reviews/${encodeURIComponent(restaurantId)}/${encodeURIComponent(reviewId)}`,
      { method: "DELETE", headers: authHeaders() }
    );
    const data = await response.json();
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || "Could not delete this review.");
    }
    updateReviewState(currentReviews.filter((review) => review.id !== reviewId));
    await reviewsRefreshRef.current?.();
    addNotification("system", `🗑️ ${t('review_from') || 'Review from'} ${customerName} ${t('deleted') || 'deleted'}`);
  } catch (error) {
    console.error("Could not delete review:", error);
    setMsgError(error.message || "Could not delete this review.");
    addNotification("error", "Could not delete this review.");
  } finally {
    setReviewActionLoading(false);
  }
};

const clearCustomerReviews = async () => {
  if (!window.confirm(t('confirm_clear_all_reviews') || 'Are you sure you want to delete ALL customer reviews?')) return;
  setReviewActionLoading(true);
  setMsgError(null);
  try {
    const response = await dashboardFetch(
      `${API}/api/reviews/${encodeURIComponent(restaurantId)}`,
      { method: "DELETE", headers: authHeaders() }
    );
    const data = await response.json();
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || "Could not clear customer reviews.");
    }
    updateReviewState([]);
    await reviewsRefreshRef.current?.();
    addNotification("system", `🗑️ ${t('all_reviews_cleared') || 'All reviews cleared'}`);
  } catch (error) {
    console.error("Could not clear customer reviews:", error);
    setMsgError(error.message || "Could not clear customer reviews.");
    addNotification("error", "Could not clear customer reviews.");
  } finally {
    setReviewActionLoading(false);
  }
};

function renderCustomers() {
  const reviews = currentReviews;
  const summary = summarizeReviews(reviews);

  return (
    <div style={styles.card}>
      {/* Header with Clear All button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-people" style={{ marginRight: "8px" }}></i> {t('customers') || 'Customers'}
        </h3>
        {reviews.length > 0 && (
          <button 
            onClick={clearCustomerReviews}
            disabled={reviewActionLoading}
            style={{
              padding: "6px 14px",
              borderRadius: "6px",
              border: "1px solid rgba(239,68,68,0.2)",
              background: "rgba(239,68,68,0.08)",
              color: "#EF4444",
              cursor: "pointer",
              fontSize: "12px",
              fontWeight: 500,
              transition: "all 0.2s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <i className="bi bi-trash"></i> {reviewActionLoading ? "Deleting…" : t('clear_all') || 'Clear All'}
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "16px" }}>
        <div style={{ padding: "12px", borderRadius: "8px", textAlign: "center", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
          <div style={{ fontSize: "24px", fontWeight: 700, color: blue }}>{stats.totalOrders || 0}</div>
          <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_orders') || 'Total Orders'}</div>
        </div>
        <div style={{ padding: "12px", borderRadius: "8px", textAlign: "center", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
          <div style={{ fontSize: "24px", fontWeight: 700, color: '#F59E0B' }}>{summary.averageRating.toFixed(1)}★</div>
          <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('avg_rating') || 'Avg Rating'}</div>
        </div>
        <div style={{ padding: "12px", borderRadius: "8px", textAlign: "center", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
          <div style={{ fontSize: "24px", fontWeight: 700, color: green }}>{summary.reviewCount}</div>
          <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('reviews') || 'Reviews'}</div>
        </div>
      </div>

      {/* Reviews List with Delete Buttons */}
      {msgLoading ? (
        <p role="status" style={{ textAlign: "center", padding: "20px" }}>{t('loading_reviews') || "Loading customer reviews…"}</p>
      ) : msgError ? (
        <p role="alert" style={{ color: red, textAlign: "center", padding: "20px" }}>{msgError}</p>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: "center", padding: "20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-chat-dots" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
          {t('no_customer_reviews_yet') || 'No customer reviews yet'}
        </div>
      ) : (
        reviews.slice(0, 10).map(review => {
          // Parse the auto-generated message to extract table info
          const tableMatch = review.message?.match(/Table\s*(\d+)/i);
          const extractedTable = tableMatch ? tableMatch[1] : (review.tableNumber || null);
          const isAutoMessage = review.message?.startsWith('Rating:') || review.message?.startsWith('Customer rated');
          
          return (
            <div 
              key={review.id} 
              style={{ 
                padding: "10px 14px", 
                borderRadius: "8px", 
                marginBottom: "8px", 
                background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', 
                border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0', 
                fontSize: "13px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 600, color: isDarkMode ? '#F8FAFC' : '#0F172A' }}>
                    <i className="bi bi-person" style={{ marginRight: "4px" }}></i> {review.customerName || (t('anonymous') || 'Anonymous')}
                  </span>
                  {review.rating && (
                    <span style={{ color: '#F59E0B', fontSize: "14px" }}>
                      {'★'.repeat(Math.round(review.rating))}
                      {'☆'.repeat(5 - Math.round(review.rating))}
                      <span style={{ marginLeft: "4px", color: isDarkMode ? '#94A3B8' : '#64748B', fontSize: "11px" }}>
                        ({review.rating.toFixed(1)})
                      </span>
                    </span>
                  )}
                  {extractedTable && (
                    <span style={{ 
                      fontSize: "11px", 
                      color: isDarkMode ? '#94A3B8' : '#64748B',
                      background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
                      padding: "2px 8px",
                      borderRadius: "12px"
                    }}>
                      <i className="bi bi-table"></i> {t('table') || 'Table'} {extractedTable}
                    </span>
                  )}
                  <span style={{ fontSize: "10px", color: isDarkMode ? '#64748B' : '#94A3B8' }}>
                    <i className="bi bi-clock"></i> {review.timestamp && Number.isFinite(new Date(review.timestamp).getTime()) ? new Date(review.timestamp).toLocaleString() : (t('na') || 'N/A')}
                  </span>
                </div>
                {review.message && !isAutoMessage && (
                  <div style={{ 
                    color: isDarkMode ? '#CBD5E1' : '#334155', 
                    marginTop: "4px",
                    fontSize: "12px",
                    padding: "4px 8px",
                    background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
                    borderRadius: "4px",
                    borderLeft: `3px solid ${gold}`
                  }}>
                    <i className="bi bi-chat-quote" style={{ marginRight: "4px", color: gold, fontSize: "10px" }}></i> 
                    {review.message}
                  </div>
                )}
              </div>
              <button
                onClick={() => deleteCustomerReview(review.id, review.customerName || (t('anonymous') || 'Anonymous'))}
                disabled={reviewActionLoading}
                style={{
                  padding: "6px 10px",
                  borderRadius: "6px",
                  border: "1px solid rgba(239,68,68,0.2)",
                  background: "rgba(239,68,68,0.08)",
                  color: "#EF4444",
                  cursor: "pointer",
                  fontSize: "14px",
                  transition: "all 0.2s ease",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginLeft: "8px"
                }}
                title={t('delete_review') || 'Delete this review'}
              >
                <i className="bi bi-trash"></i>
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}
  function renderMarketing() {
    return (
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
          <h3 style={styles.cardTitle}><i className="bi bi-megaphone" style={{ marginRight: "8px" }}></i> {t('marketing')} ({campaigns.length})</h3>
          <button style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }} onClick={() => setShowCampaignModal(true)}>
            <i className="bi bi-plus-lg"></i> {t('create_campaign')}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: "12px" }}>
          {campaigns.length === 0 ? (
            <div style={{ textAlign: "center", padding: "30px", gridColumn: "1 / -1", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              <i className="bi bi-megaphone" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
              {t('no_campaigns')}
            </div>
          ) : (
            campaigns.map(campaign => (
              <div key={campaign.id} style={{ padding: "16px", borderRadius: "10px", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 600, fontSize: "14px" }}>{campaign.name}</span>
                  <span style={{
                    ...styles.statusBadge,
                    background: campaign.status === 'Active' ? (isDarkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5') : (isDarkMode ? 'rgba(251,191,36,0.2)' : '#FEF3C7'),
                    color: campaign.status === 'Active' ? '#10B981' : '#F59E0B',
                    fontSize: "9px"
                  }}>
                    {t(campaign.status?.toLowerCase() || 'active')}
                  </span>
                </div>
                <p style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B', margin: "4px 0" }}>{campaign.description}</p>
                <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                  {t('discount')}: {campaign.discount || '0%'} • {campaign.startDate} → {campaign.endDate}
                </div>
                <div style={{ display: "flex", gap: "4px", marginTop: "8px", flexWrap: "wrap" }}>
                  <button 
                    style={{ padding: "2px 10px", borderRadius: "4px", border: "none", background: campaign.status === 'Active' ? '#F59E0B' : '#10B981', color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                    onClick={() => toggleCampaignStatus(campaign.id)}
                  >
                    {campaign.status === 'Active' ? t('pause') : t('activate')}
                  </button>
                  <button 
                    style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: red, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                    onClick={() => deleteCampaign(campaign.id)}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }
  function renderAnalytics() {
    const summaryMetrics = [
      { label: t('today_revenue') || 'Today revenue', value: `ETB ${stats.todayRevenue.toFixed(2)}`, color: green },
      { label: t('weekly_revenue') || 'Last 7 days', value: `ETB ${stats.weekRevenue.toFixed(2)}`, color: blue },
      { label: t('monthly_revenue') || 'This month', value: `ETB ${stats.monthRevenue.toFixed(2)}`, color: green },
      { label: t('total_orders') || 'Total orders', value: String(stats.totalOrders), color: blue },
      { label: t('completed_orders') || 'Completed orders', value: String(stats.completedOrders), color: purple },
      { label: t('avg_order_value') || 'Avg. confirmed order', value: `ETB ${stats.avgOrderValue.toFixed(2)}`, color: purple },
      { label: t('confirmed_payments') || 'Confirmed payments', value: `${stats.confirmedPaymentCount} · ETB ${stats.confirmedPaymentAmount.toFixed(2)}`, color: green },
      { label: t('pending_payments') || 'Pending payments', value: `${stats.pendingPaymentCount} · ETB ${stats.pendingPaymentAmount.toFixed(2)}`, color: '#F59E0B' },
      { label: t('goomenu_commission') || 'GooMenu commission', value: `ETB ${stats.commissionAmount.toFixed(2)}`, color: '#EF4444' },
      { label: t('avg_rating') || 'Average rating', value: `${currentReviewSummary.averageRating.toFixed(1)}★ · ${stats.feedbackCount} ${t('reviews') || 'reviews'}`, color: '#F59E0B' },
      { label: t('busiest_hour') || 'Busiest ordering hour', value: `${stats.busyHour} (${stats.busyHourOrders})`, color: blue },
    ];

  return (
    <div style={styles.card}>
      <h3 style={styles.cardTitle}><i className="bi bi-graph-up-arrow" style={{ marginRight: "8px" }}></i> {t('analytics')}</h3>
      
        <div className="ownerAnalyticsMetricsGrid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px", marginBottom: "20px" }}>
          {summaryMetrics.map((metric) => (
            <div key={metric.label} style={{ minWidth: 0, padding: "12px", borderRadius: "8px", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0', textAlign: "center" }}>
              <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{metric.label}</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: metric.color, overflowWrap: "anywhere" }}>{metric.value}</div>
            </div>
          ))}
      </div>

      {/* Only show charts if there's real data */}
      {stats.dailyRevenue && stats.dailyRevenue.some(d => d.revenue > 0) ? (
          <div className="ownerAnalyticsChartsGrid" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" }}>
          <div>
            <h4 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('weekly_revenue_trends')}</h4>
            <div style={{ width: "100%", height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.dailyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#334155' : '#E2E8F0'} />
                  <XAxis dataKey="day" stroke={isDarkMode ? '#94A3B8' : '#94A3B8'} fontSize={10} />
                  <YAxis stroke={isDarkMode ? '#94A3B8' : '#94A3B8'} fontSize={10} />
                  <Tooltip 
                    contentStyle={{ background: isDarkMode ? '#1E293B' : '#FFFFFF', border: `1px solid ${isDarkMode ? '#334155' : '#E2E8F0'}`, borderRadius: '8px' }}
                    formatter={(value) => [`ETB ${value.toFixed(2)}`, 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill={blue} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <h4 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('sales_by_category')}</h4>
            <div style={{ width: "100%", height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.salesByCategory} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {stats.salesByCategory.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ background: isDarkMode ? '#1E293B' : '#FFFFFF', border: `1px solid ${isDarkMode ? '#334155' : '#E2E8F0'}`, borderRadius: '8px' }}
                    formatter={(value) => [`ETB ${value.toFixed(2)}`, 'Sales']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: "30px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-bar-chart" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }}></i>
          {t('no_data_available')}
        </div>
      )}

      {stats.mostOrdered && stats.mostOrdered.length > 0 && (
        <div style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('top_selling_items')}</h4>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {stats.mostOrdered.map((item, idx) => (
              <span key={idx} style={{ padding: "4px 12px", borderRadius: "20px", background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#EFF4FF', fontSize: "12px", color: blue, fontWeight: 500 }}>
                #{idx + 1} {item.name} ({item.count} {t('orders')})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
function renderRatingModal() {
  if (!showRatingModal) return null;
  const rating = ratingModalRating;
  const setRating = setRatingModalRating;
  const feedbackText = ratingModalText;
  const setFeedbackText = setRatingModalText;
  const isSubmitting = ratingModalSubmitting;
  const setIsSubmitting = setRatingModalSubmitting;

  
  return (
    <div style={styles.modalOverlay} onClick={() => setShowRatingModal(false)}>
      <div style={{ ...styles.modal, maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}>
            <i className="bi bi-star" style={{ color: '#F59E0B', marginRight: "8px" }}></i>
            {t('rate_us')}
          </h3>
          <button style={styles.modalClose} onClick={() => setShowRatingModal(false)}>✕</button>
        </div>
        
        <p style={{ fontSize: "13px", color: isDarkMode ? '#94A3B8' : '#64748B', marginBottom: "16px" }}>
          {t('how_was_your_experience')}
        </p>
        
        {/* Star Rating */}
        <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginBottom: "16px" }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              style={{
                background: "none",
                border: "none",
                fontSize: "32px",
                cursor: "pointer",
                color: star <= rating ? '#F59E0B' : (isDarkMode ? '#334155' : '#E2E8F0'),
                transition: "all 0.2s ease",
                transform: star <= rating ? 'scale(1.1)' : 'scale(1)'
              }}
              onClick={() => setRating(star)}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = star <= rating ? 'scale(1.1)' : 'scale(1)'}
            >
              ★
            </button>
          ))}
        </div>
        
        {/* Rating Label */}
        <p style={{ 
          textAlign: "center", 
          fontSize: "14px", 
          fontWeight: 600,
          color: isDarkMode ? '#F8FAFC' : ink,
          marginBottom: "12px"
        }}>
         {rating === 1 && <><i className="bi bi-emoji-frown"></i> Poor</>}
{rating === 2 && <><i className="bi bi-emoji-neutral"></i> Fair</>}
{rating === 3 && <><i className="bi bi-emoji-smile"></i> Good</>}
{rating === 4 && <><i className="bi bi-emoji-laughing"></i> Very Good</>}
{rating === 5 && <><i className="bi bi-star-fill"></i> Excellent!</>}
        </p>
        
        {/* Feedback Text - Optional, Name NOT required */}
        <textarea
          style={{ 
            width: "100%", 
            padding: "12px 14px", 
            borderRadius: "8px", 
            border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F8FAFC",
            color: isDarkMode ? '#F8FAFC' : ink,
            fontSize: "14px",
            outline: "none",
            minHeight: "80px",
            resize: "vertical",
            fontFamily: "'Inter', sans-serif"
          }}
          placeholder={t('share_your_experience_optional')}
          value={feedbackText}
          onChange={(e) => setFeedbackText(e.target.value)}
        />
        
        {/* Note: Name NOT required */}
        <p style={{ 
          fontSize: "11px", 
          color: isDarkMode ? '#64748B' : '#94A3B8',
          marginTop: "6px",
          marginBottom: "16px"
        }}>
          <i className="bi bi-info-circle"></i> {t('anonymous_allowed_no_name_needed')}
        </p>
        
        {/* Actions */}
        <div style={styles.modalActions}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }}
            onClick={() => setShowRatingModal(false)}
          >
            {t('cancel')}
          </button>
          <button 
            style={{ 
              ...styles.modalBtn, 
              ...styles.modalBtnPrimary,
              opacity: isSubmitting ? 0.6 : 1,
              cursor: isSubmitting ? 'default' : 'pointer'
            }}
            onClick={() => {
              if (isSubmitting) return;
              setIsSubmitting(true);
              
              // Call the submit function
              handleAnonymousFeedbackSubmit(rating, feedbackText, null);
              
              // Reset after submission
              setTimeout(() => {
                setIsSubmitting(false);
                setRating(5);
                setFeedbackText('');
              }, 500);
            }}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <><i className="bi bi-arrow-repeat" style={{ animation: "spin 1s linear infinite" }}></i> {t('sending')}</>
            ) : (
              <><i className="bi bi-send"></i> {t('send')}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

  function renderInventory() {
    return (
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
          <h3 style={styles.cardTitle}><i className="bi bi-box-seam" style={{ marginRight: "8px" }}></i> {t('inventory')} ({inventory.length} {t('items')})</h3>
          <button style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }} onClick={() => setShowAddInventory(true)}>
            <i className="bi bi-plus-lg"></i> {t('add_item')}
          </button>
        </div>

        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>{t('name')}</th>
                <th style={styles.th}>{t('quantity')}</th>
                <th style={styles.th}>{t('unit')}</th>
                <th style={styles.th}>{t('threshold')}</th>
                <th style={styles.th}>{t('status')}</th>
                <th style={styles.th}>{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "30px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                    <i className="bi bi-box" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
                    {t('no_inventory')}
                  </td>
                </tr>
              ) : (
                inventory.map(item => {
                  const percentage = item.threshold > 0 ? (item.quantity / item.threshold) * 100 : 100;
                  const isLow = percentage < 60;
                  const isCritical = percentage < 30;
                  
                  return (
                    <tr key={item.id} style={styles.tr}>
                      <td style={styles.td}><span style={{ fontWeight: 500 }}>{item.name}</span></td>
                      <td style={styles.td}>{item.quantity}</td>
                      <td style={styles.td}>{item.unit || 'kg'}</td>
                      <td style={styles.td}>{item.threshold || 10}</td>
                      <td style={styles.td}>
                        <span style={{
                          ...styles.statusBadge,
                          background: isCritical ? (isDarkMode ? 'rgba(239,68,68,0.2)' : '#FEE2E2') : 
                                     isLow ? (isDarkMode ? 'rgba(251,191,36,0.2)' : '#FEF3C7') : 
                                     (isDarkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5'),
                          color: isCritical ? '#EF4444' : isLow ? '#F59E0B' : '#10B981'
                        }}>
                          {isCritical ? t('critical') : isLow ? t('low_stock') : t('in_stock')}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                          {isLow && (
                            <button 
                              style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: blue, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                              onClick={() => reorderItem(item.id)}
                            >
                              {t('reorder')}
                            </button>
                          )}
                          <button 
                            style={{ padding: "2px 8px", borderRadius: "4px", border: "none", background: red, color: "#FFF", fontSize: "10px", cursor: "pointer" }}
                            onClick={() => deleteInventoryItem(item.id)}
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
   function renderFinance() {
    const totalRevenue = stats.weekRevenue || 0;
    
    return (
      <div style={styles.card}>
        <h3 style={styles.cardTitle}><i className="bi bi-wallet2" style={{ marginRight: "8px" }}></i> {t('finance')}</h3>
        
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "20px" }}>
          <div style={{ padding: "16px", borderRadius: "8px", background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5', border: isDarkMode ? '1px solid rgba(16,185,129,0.2)' : '1px solid #A7F3D0' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('revenue')}</div>
            <div style={{ fontSize: "24px", fontWeight: 700, color: green }}>ETB {totalRevenue.toFixed(2)}</div>
          </div>
          <div style={{ padding: "16px", borderRadius: "8px", background: isDarkMode ? 'rgba(239,68,68,0.08)' : '#FEE2E2', border: isDarkMode ? '1px solid rgba(239,68,68,0.2)' : '1px solid #FCA5A5' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('expenses')}</div>
            <div style={{ fontSize: "24px", fontWeight: 700, color: red }}>ETB {stats.expenses?.toFixed(2) || '0.00'}</div>
          </div>
          <div style={{ padding: "16px", borderRadius: "8px", background: isDarkMode ? 'rgba(37,99,235,0.08)' : '#DBEAFE', border: isDarkMode ? '1px solid rgba(37,99,235,0.2)' : '1px solid #93C5FD' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('profit')}</div>
            <div style={{ fontSize: "24px", fontWeight: 700, color: blue }}>ETB {stats.profit?.toFixed(2) || '0.00'}</div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
          <div style={{ padding: "12px", borderRadius: "8px", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('tax')}</div>
            <div style={{ fontSize: "18px", fontWeight: 600 }}>ETB {stats.tax?.toFixed(2) || '0.00'}</div>
          </div>
          <div style={{ padding: "12px", borderRadius: "8px", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('refunds')}</div>
            <div style={{ fontSize: "18px", fontWeight: 600 }}>ETB {stats.refunds?.toFixed(2) || '0.00'}</div>
          </div>
          <div style={{ padding: "12px", borderRadius: "8px", background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0' }}>
            <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('pending_orders')}</div>
            <div style={{ fontSize: "18px", fontWeight: 600 }}>{stats.pendingOrders || 0}</div>
          </div>
        </div>
      </div>
    );
  }
  function renderAddInventoryModal() {
  if (!showAddInventory) return null;
  return (
    <div style={styles.modalOverlay} onClick={() => setShowAddInventory(false)}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}><i className="bi bi-box-seam"></i> {t('add_inventory_item')}</h3>
          <button style={styles.modalClose} onClick={() => setShowAddInventory(false)}>✕</button>
        </div>
        <input 
          style={styles.modalInput} 
          placeholder={t('item_name') + " *"} 
          value={newInventory.name} 
          onChange={(e) => setNewInventory({ ...newInventory, name: e.target.value })} 
        />
        <input 
          style={styles.modalInput} 
          placeholder={t('quantity') + " *"} 
          type="number" 
          value={newInventory.quantity} 
          onChange={(e) => setNewInventory({ ...newInventory, quantity: e.target.value })} 
        />
        <select 
          style={styles.modalInput} 
          value={newInventory.unit} 
          onChange={(e) => setNewInventory({ ...newInventory, unit: e.target.value })}
        >
          <option value="kg">kg</option>
          <option value="L">L</option>
          <option value="g">g</option>
          <option value="ml">ml</option>
          <option value="pcs">pcs</option>
        </select>
        <input 
          style={styles.modalInput} 
          placeholder={t('threshold')} 
          type="number" 
          value={newInventory.threshold} 
          onChange={(e) => setNewInventory({ ...newInventory, threshold: e.target.value })} 
        />
        <div style={styles.modalActions}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} 
            onClick={() => setShowAddInventory(false)}
          >
            {t('cancel')}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} 
            onClick={addInventoryItem}
          >
            {t('add_item')}
          </button>
        </div>
      </div>
    </div>
  );
}
 function renderCustomerFeedback() {
  const reviews = currentReviews;
  const summary = summarizeReviews(reviews);
  return (
    <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-star" style={{ marginRight: "8px", color: '#F59E0B' }}></i> 
          {t('customer_feedback')} ({summary.reviewCount} {t('reviews')}) · {restaurant?.name || "Restaurant"}
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {reviews.length > 0 && (
            <span style={{
              fontSize: "12px",
              color: isDarkMode ? '#94A3B8' : '#64748B',
              background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
              padding: "4px 12px",
              borderRadius: "20px"
            }}>
              {t('avg')}: {summary.averageRating.toFixed(1)}★
            </span>
          )}
          {reviews.length > 0 && (
            <button type="button" onClick={clearCustomerReviews} disabled={reviewActionLoading}
              style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, color: red }}>
              {reviewActionLoading ? "Deleting…" : t('clear_all') || "Clear All"}
            </button>
          )}
        </div>
      </div>
      
      {msgLoading ? (
        <div style={{ textAlign: "center", padding: "30px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-arrow-repeat" style={{ fontSize: "24px", display: "block", marginBottom: "8px", animation: "spin 1s linear infinite" }}></i>
          {t('loading_reviews')}
        </div>
      ) : msgError ? (
        <div style={{ textAlign: "center", padding: "30px", color: red }}>
          <i className="bi bi-exclamation-circle" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
          {msgError}
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-chat-square-text" style={{ fontSize: "48px", display: "block", marginBottom: "12px", opacity: 0.5 }}></i>
          <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_feedback')}</p>
          <p style={{ fontSize: "13px" }}>{t('real_reviews_will_appear')}</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "500px", overflowY: "auto" }}>
          {reviews.map((review) => (
            <div 
              key={review.id}
              style={{ 
                padding: "14px 18px", 
                borderRadius: "10px", 
                background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', 
                border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
                position: "relative"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: "14px", color: isDarkMode ? '#F8FAFC' : ink }}>
                    {review.customerName || 'Customer'}
                  </span>
                  {review.tableNumber && (
                    <span style={{ 
                      fontSize: "11px", 
                      color: isDarkMode ? '#94A3B8' : '#64748B', 
                      marginLeft: "8px",
                      background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
                      padding: "2px 8px",
                      borderRadius: "12px"
                    }}>
                      {t('table')} {review.tableNumber}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div style={{ color: '#F59E0B', fontSize: "14px" }}>
                    {'★'.repeat(Math.round(review.rating || 5))}
                  </div>
                  <button 
                    style={{ 
                      padding: "4px 8px",
                      borderRadius: "4px",
                      border: "none",
                      background: '#EF4444',
                      color: "#FFF",
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      opacity: 0.7,
                      transition: "opacity 0.2s"
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = 0.7}
                    onClick={() => deleteCustomerReview(review.id, review.customerName || "Customer")}
                    disabled={reviewActionLoading}
                    title={t('delete_review')}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                </div>
              </div>
              
              <p style={{ 
                fontSize: "14px", 
                margin: "6px 0", 
                color: isDarkMode ? '#F8FAFC' : ink,
                lineHeight: 1.5
              }}>
                "{review.message}"
              </p>
              
              <div style={{ 
                fontSize: "10px", 
                color: isDarkMode ? '#64748B' : '#94A3B8'
              }}>
                <i className="bi bi-clock" style={{ marginRight: "4px" }}></i>
                {review.timestamp && Number.isFinite(new Date(review.timestamp).getTime())
                  ? new Date(review.timestamp).toLocaleString()
                  : t('na') || "N/A"} · {review.serviceMode === "self_service" ? "Self-Service" : "Waiter Service"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
 function renderQRManagement() {
  // Get all waiters
  const waiters = teamMembers.filter(m => m.role === 'Waiter' || m.role === 'waiter');

  return (
    <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-qr-code" style={{ marginRight: "8px", color: blue }}></i> 
          {t('qr_management')}
        </h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }}
            onClick={generateEntranceQR}
          >
            <i className="bi bi-door-open"></i> {t('entrance_qr')}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px", background: 'linear-gradient(135deg, #D4AF7A, #B8945A)' }}
            onClick={generateWaiterQR}
          >
            <i className="bi bi-person"></i> {t('waiter_qr')}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px", background: 'linear-gradient(135deg, #10B981, #059669)' }}
            onClick={generateAllTableQRs}
          >
            <i className="bi bi-table"></i> {t('print_all_qr')}
          </button>
        </div>
      </div>
      <div style={{
        padding: "16px",
        marginBottom: "16px",
        borderRadius: "12px",
        background: isDarkMode ? "rgba(154,106,69,0.12)" : "#F8EFE7",
        border: isDarkMode ? "1px solid rgba(212,175,122,0.25)" : "1px solid #D9C1A7",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h4 style={{ margin: 0, color: isDarkMode ? "#F8FAFC" : ink }}>Kitchen Dashboard QR Code</h4>
            <p style={{ margin: "5px 0 0", fontSize: 12, color: isDarkMode ? "#CBD5E1" : "#6F5847" }}>
              Give this restaurant-specific link to authorized kitchen staff.
            </p>
          </div>
          <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "8px 14px", fontSize: 12 }} onClick={() => setShowKitchenQR((visible) => !visible)}>
            <i className="bi bi-qr-code"></i> {showKitchenQR ? "Hide Kitchen QR" : "Show Kitchen QR"}
          </button>
        </div>
        {showKitchenQR && (
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <div id="kitchen-qr-canvas" style={{ display: "inline-block", padding: 14, background: "#FFFFFF", borderRadius: 12 }}>
              <QRCodeCanvas value={`${getAppOrigin()}/kitchen/${encodeURIComponent(String(restaurantId))}`} size={220} level="H" includeMargin bgColor="#FFFFFF" fgColor="#211A17" />
            </div>
            <p style={{ wordBreak: "break-all", fontSize: 12, color: isDarkMode ? "#CBD5E1" : "#6F5847" }}>
              {getAppOrigin()}/kitchen/{restaurantId}
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" style={styles.modalBtn} onClick={() => {
                navigator.clipboard.writeText(`${getAppOrigin()}/kitchen/${encodeURIComponent(String(restaurantId))}`);
                addNotification("system", "✅ Kitchen dashboard link copied");
              }}>Copy Link</button>
              <button type="button" style={styles.modalBtn} onClick={() => {
                const canvas = document.querySelector("#kitchen-qr-canvas canvas");
                if (!canvas) return;
                const link = document.createElement("a");
                link.download = `Kitchen-QR-${restaurant?.name || "MenuNova"}.png`;
                link.href = canvas.toDataURL("image/png");
                link.click();
              }}>Download</button>
              <button type="button" style={styles.modalBtn} onClick={() => window.open(`${getAppOrigin()}/kitchen/${encodeURIComponent(String(restaurantId))}`, "_blank")}>
                Open Kitchen
              </button>
            </div>
          </div>
        )}
      </div>
 {showEntranceQR && entranceQRData && (
  <div style={{ 
    textAlign: "center", 
    padding: "20px",
    background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
    borderRadius: "12px",
    border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
    marginBottom: "16px"
  }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "8px" }}>
      <i className="bi bi-door-open" style={{ color: blue, fontSize: "20px" }}></i>
      <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 600, color: isDarkMode ? '#F8FAFC' : ink }}>
        {t('entrance_qr_code')}
      </h4>
    </div>
    <p style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B', marginBottom: "12px" }}>
      {t('scan_for_attendance_checkin')}
    </p>
    <div id="qr-entrance-canvas" style={{ display: 'inline-block', padding: '16px', background: '#FFFFFF', borderRadius: '12px' }}>
      <QRCodeCanvas 
        value={entranceQRData} 
        size={260} 
        level="H" 
        includeMargin={true}
        bgColor="#FFFFFF"
        fgColor="#0F172A"
      />
    </div>
    <div style={{ marginTop: "12px", fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B', wordBreak: "break-all" }}>
      <strong>{t('link')}:</strong> {getAppOrigin()}/attendance/checkin/{restaurantId}
    </div>
    <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "12px", flexWrap: "wrap" }}>
      <button 
        style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "11px" }}
        onClick={() => {
          const url = `${getAppOrigin()}/attendance/checkin/${restaurantId}`;
          navigator.clipboard.writeText(url);
          addNotification('system', t('entrance_link_copied') || '✅ Link copied');
        }}
      >
        <i className="bi bi-clipboard"></i> {t('copy_link') || 'Copy'}
      </button>
      <button 
        style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #10B981, #059669)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
        onClick={() => {
          const wrapper = document.getElementById('qr-entrance-canvas');
          const canvas = wrapper?.querySelector('canvas');
          if (canvas) {
            const link = document.createElement('a');
            link.download = `Entrance-QR-${restaurant?.name || 'MenuNova'}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            addNotification('system', '✅ Entrance QR downloaded');
          }
        }}
      >
        <i className="bi bi-download"></i> {t('download') || 'Download'}
      </button>
      <button 
        style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
        onClick={() => {
          const wrapper = document.getElementById('qr-entrance-canvas');
          const canvas = wrapper?.querySelector('canvas');
          if (!canvas) return;
          const dataUrl = canvas.toDataURL('image/png');
          const w = window.open('', '_blank');
          w.document.write(`<html><head><title>Entrance QR</title><style>body{font-family:Arial;text-align:center;padding:40px}h1{color:#D4AF7A;font-size:24px}img{width:350px;height:350px;border:3px solid #D4AF7A;border-radius:12px;padding:12px}</style></head><body><h1>${restaurant?.name || 'Menu Nova'}</h1><p>Entrance Attendance QR</p><img src="${dataUrl}" /><p style="margin-top:20px">📱 Scan to check in</p><script>window.onload=function(){setTimeout(window.print,500)}</script></body></html>`);
          w.document.close();
        }}
      >
        <i className="bi bi-printer"></i> {t('print') || 'Print'}
      </button>
      <button 
        style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "11px" }}
        onClick={() => {
          window.open(`${getAppOrigin()}/attendance/checkin/${restaurantId}`, '_blank');
        }}
      >
        <i className="bi bi-box-arrow-up-right"></i> {t('open') || 'Open'}
      </button>
      <button 
        style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "11px" }}
        onClick={() => setShowEntranceQR(false)}
      >
        {t('close') || 'Close'}
      </button>
    </div>
  </div>
)}

     {showWaiterQR && waiterQRData && (
  <div style={{ 
    textAlign: "center", 
    padding: "20px",
    background: isDarkMode ? 'rgba(212,175,122,0.05)' : '#FDF8F0',
    borderRadius: "12px",
    border: isDarkMode ? '1px solid rgba(212,175,122,0.2)' : '1px solid #D4AF7A',
    marginBottom: "16px"
  }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "8px" }}>
      <i className="bi bi-person" style={{ color: '#D4AF7A', fontSize: "20px" }}></i>
      <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 600, color: isDarkMode ? '#F8FAFC' : ink }}>
        {t('waiter_qr_code')}
      </h4>
    </div>
    <p style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B', marginBottom: "12px" }}>
      {t('scan_for_waiter_dashboard')}
    </p>
    <div id="qr-waiter-canvas" style={{ display: 'inline-block', padding: '16px', background: '#FFFFFF', borderRadius: '12px' }}>
      <QRCodeCanvas 
        value={waiterQRData} 
        size={260} 
        level="H" 
        includeMargin={true}
        bgColor="#FFFFFF"
        fgColor="#0F172A"
      />
    </div>
    <div style={{ marginTop: "12px", fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B', wordBreak: "break-all" }}>
      <strong>{t('link')}:</strong> {getAppOrigin()}/waiter/{restaurantId}
    </div>
    <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "12px", flexWrap: "wrap" }}>
      <button 
        style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #D4AF7A, #B8945A)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
        onClick={() => {
          const url = `${getAppOrigin()}/waiter/${restaurantId}`;
          navigator.clipboard.writeText(url);
          addNotification('system', t('waiter_link_copied') || '✅ Link copied');
        }}
      >
        <i className="bi bi-clipboard"></i> {t('copy_link') || 'Copy'}
      </button>
      <button 
        style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #10B981, #059669)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
        onClick={() => {
          const wrapper = document.getElementById('qr-waiter-canvas');
          const canvas = wrapper?.querySelector('canvas');
          if (canvas) {
            const link = document.createElement('a');
            link.download = `Waiter-QR-${restaurant?.name || 'MenuNova'}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            addNotification('system', '✅ Waiter QR downloaded');
          }
        }}
      >
        <i className="bi bi-download"></i> {t('download') || 'Download'}
      </button>
      <button 
        style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
        onClick={() => {
          const wrapper = document.getElementById('qr-waiter-canvas');
          const canvas = wrapper?.querySelector('canvas');
          if (!canvas) return;
          const dataUrl = canvas.toDataURL('image/png');
          const w = window.open('', '_blank');
          w.document.write(`<html><head><title>Waiter QR</title><style>body{font-family:Arial;text-align:center;padding:40px}h1{color:#D4AF7A;font-size:24px}img{width:350px;height:350px;border:3px solid #D4AF7A;border-radius:12px;padding:12px}</style></head><body><h1>${restaurant?.name || 'Menu Nova'}</h1><p>Waiter Dashboard QR</p><img src="${dataUrl}" /><p style="margin-top:20px">📱 Scan to open waiter dashboard</p><script>window.onload=function(){setTimeout(window.print,500)}</script></body></html>`);
          w.document.close();
        }}
      >
        <i className="bi bi-printer"></i> {t('print') || 'Print'}
      </button>
      <button 
        style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "11px" }}
        onClick={() => {
          window.open(`${getAppOrigin()}/waiter/${restaurantId}`, '_blank');
        }}
      >
        <i className="bi bi-box-arrow-up-right"></i> {t('open') || 'Open'}
      </button>
      <button 
        style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "11px" }}
        onClick={() => setShowWaiterQR(false)}
      >
        {t('close') || 'Close'}
      </button>
    </div>
  </div>
)}

      {/* Table QR Codes */}
      <div style={{ marginTop: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <h4 style={{ fontSize: "13px", fontWeight: 600, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-table"></i> {t('table_qr_codes')}
          </h4>
          <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {tables.length} {t('tables')} • {t('click_to_generate_qr')}
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "12px" }}>
          {tables.map(table => {
            const tableNumber = getTableNumber(table);
            return (
              <div key={table.id} style={{ 
                padding: "12px", 
                borderRadius: "10px", 
                textAlign: "center", 
                background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', 
                border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
                transition: "all 0.2s ease",
                cursor: "pointer",
                position: "relative"
              }}
              onClick={() => generateTableQR(tableNumber)}
              >
                <div style={{ 
                  position: "absolute", 
                  top: "4px", 
                  right: "8px", 
                  fontSize: "10px",
                  color: isDarkMode ? '#94A3B8' : '#64748B'
                }}>
                  <i className="bi bi-qr-code"></i>
                </div>
                <i className="bi bi-table" style={{ fontSize: "24px", color: purple }}></i>
                <div style={{ fontSize: "16px", fontWeight: 700, marginTop: "4px", color: isDarkMode ? '#F8FAFC' : ink }}>{table.name}</div>
                <div style={{ fontSize: "10px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('tap_to_generate_qr')}</div>
                {/* Test Call Button */}
                <button 
                  style={{ 
                    marginTop: "8px",
                    padding: "4px 10px",
                    borderRadius: "6px",
                    border: "none",
                    background: orange,
                    color: "#FFF",
                    fontSize: "10px",
                    cursor: "pointer",
                    width: "100%"
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    sendWaiterCall(tableNumber, `Call from ${table.name}`);
                    addNotification('system', `📞 ${t('test_call_sent')} ${tableNumber}`);
                  }}
                >
                  <i className="bi bi-bell"></i> {t('test_call')}
                </button>
              </div>
            );
          })}
          {tables.length === 0 && (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('no_tables_configured_add_first')}
            </div>
          )}
        </div>
      </div>

      {/* Individual Waiter QR Codes */}
      <div style={{ marginTop: "16px" }}>
        <h4 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-person"></i> {t('individual_waiter_qr')}
        </h4>
        {waiters.length === 0 ? (
          <div style={{ textAlign: "center", padding: "20px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('no_waiters_found')}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "12px" }}>
            {waiters.map(waiter => (
              <div key={waiter.id} style={{ 
                padding: "12px", 
                borderRadius: "10px", 
                textAlign: "center", 
                background: isDarkMode ? 'rgba(212,175,122,0.05)' : '#FDF8F0',
                border: isDarkMode ? '1px solid rgba(212,175,122,0.15)' : '1px solid #D4AF7A',
                transition: "all 0.2s ease",
                cursor: "pointer"
              }}
              onClick={() => generateIndividualWaiterQR(waiter)}
              >
                <div style={{ 
                  width: "36px", 
                  height: "36px", 
                  borderRadius: "50%", 
                  background: 'linear-gradient(135deg, #D4AF7A, #B8945A)',
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 6px",
                  color: "#fff",
                  fontSize: "16px"
                }}>
                  <i className="bi bi-person"></i>
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: isDarkMode ? '#F8FAFC' : ink }}>{waiter.name}</div>
                <div style={{ fontSize: "10px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('click_for_qr')}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QR Modal for Tables and Individual Waiters */}
      {showQRModal && selectedQR && (
        <div style={styles.modalOverlay} onClick={() => setShowQRModal(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                {selectedQR.type === 'waiter' ? (
                  <><i className="bi bi-person" style={{ color: '#D4AF7A' }}></i> {t('qr_code')}: {selectedQR.waiterName}</>
                ) : selectedQR.type === 'table' ? (
                  <><i className="bi bi-table" style={{ color: purple }}></i> {t('qr_code')}: {selectedQR.name}</>
                ) : (
                  <><i className="bi bi-qr-code" style={{ color: blue }}></i> {t('qr_code')}: {selectedQR.name}</>
                )}
              </h3>
              <button style={styles.modalClose} onClick={() => setShowQRModal(false)}>✕</button>
            </div>
            <div style={{ textAlign: "center", padding: "12px" }}>
              <div id="qr-modal-canvas" style={{ display: 'inline-block', padding: '16px', background: '#FFFFFF', borderRadius: '12px' }}>
  <QRCodeCanvas 
    value={selectedQR.data} 
    size={260} 
    level="H" 
    includeMargin={true}
    bgColor="#FFFFFF"
    fgColor="#0F172A"
  />
</div>
              {selectedQR.type === 'table' && (
                <div style={{ marginTop: "8px" }}>
                  <p style={{ fontSize: "16px", fontWeight: 700, color: isDarkMode ? '#F8FAFC' : ink }}>
                    {selectedQR.name}
                  </p>
                  <p style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                    {t('scan_to_view_menu_table_qr')}
                  </p>
                </div>
              )}
              {selectedQR.type === 'waiter' && (
                <div style={{ marginTop: "8px" }}>
                  <p style={{ fontSize: "14px", fontWeight: 600, color: isDarkMode ? '#F8FAFC' : ink }}>
                    {selectedQR.waiterName}
                  </p>
                  <p style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                    {t('waiter_dashboard_qr')}
                  </p>
                </div>
              )}
              <div style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B', marginTop: "8px", wordBreak: "break-all" }}>
                {selectedQR.data}
              </div>
             <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "12px", flexWrap: "wrap" }}>
  {/* Copy Link */}
  <button 
    style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "11px" }}
    onClick={() => {
      navigator.clipboard.writeText(selectedQR.data);
      addNotification('system', t('link_copied') || '✅ Link copied');
    }}
  >
    <i className="bi bi-clipboard"></i> {t('copy_link') || 'Copy Link'}
  </button>

  {/* Download PNG */}
  <button 
    style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #10B981, #059669)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
    onClick={() => {
      const wrapper = document.getElementById('qr-modal-canvas');
      const canvas = wrapper?.querySelector('canvas');
      if (canvas) {
        const link = document.createElement('a');
        link.download = `QR-${selectedQR?.name || 'code'}-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        addNotification('system', '✅ QR downloaded');
      } else {
        alert('QR code not found. Please try again.');
      }
    }}
  >
    <i className="bi bi-download"></i> {t('download') || 'Download PNG'}
  </button>

  {/* Print */}
  <button 
    style={{ ...styles.modalBtn, padding: "6px 14px", fontSize: "11px", background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#FFF', border: 'none', cursor: 'pointer', borderRadius: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
    onClick={() => {
      const wrapper = document.getElementById('qr-modal-canvas');
      const canvas = wrapper?.querySelector('canvas');
      if (!canvas) {
        alert('QR code not found.');
        return;
      }
      const qrImageData = canvas.toDataURL('image/png');
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Please allow popups to print.');
        return;
      }
      printWindow.document.write(`
        <html>
          <head>
            <title>QR Code - ${selectedQR?.name || 'Menu Nova'}</title>
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 40px; }
              h1 { color: #D4AF7A; font-size: 24px; margin-bottom: 4px; }
              p { color: #666; font-size: 14px; margin: 4px 0 20px; }
              img { width: 350px; height: 350px; border: 3px solid #D4AF7A; border-radius: 12px; padding: 12px; }
              .footer { font-size: 11px; color: #999; margin-top: 20px; }
            </style>
          </head>
          <body>
            <h1>${restaurant?.name || 'Menu Nova'}</h1>
            <p>${selectedQR?.name || selectedQR?.waiterName || 'QR Code'}</p>
            <img src="${qrImageData}" alt="QR Code" />
            <p style="margin-top: 20px; font-size: 13px;">📱 Scan this QR code to continue</p>
            <div class="footer">Generated from Menu Nova • ${new Date().toLocaleString()}</div>
            <script>window.onload = function() { setTimeout(window.print, 500); } </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }}
  >
    <i className="bi bi-printer"></i> {t('print') || 'Print'}
  </button>

  {/* Open Link */}
  <button 
    style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "11px" }}
    onClick={() => {
      window.open(selectedQR.data, '_blank');
    }}
  >
    <i className="bi bi-box-arrow-up-right"></i> {t('open') || 'Open'}
  </button>
</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
 function renderResetRequests() {
  const requests = resetRequests;
  const loading = resetRequestsLoading;
  const setRequests = setResetRequests;

  const resolveRequest = async (id) => {
    try {
      await dashboardFetch(`${API}/api/reset-requests/${id}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "resolved" })
      });
      setRequests(prev => prev.map(r => r.id === id ? { ...r, status: "resolved" } : r));
      addNotification('system', '✅ Request marked as resolved');
    } catch {
      alert('Failed to resolve request.');
    }
  };

  const deleteRequest = async (id) => {
    if (!confirm('Delete this request?')) return;
    try {
      await dashboardFetch(`${API}/api/reset-requests/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      setRequests(prev => prev.filter(r => r.id !== id));
      addNotification('system', '🗑️ Request deleted');
    } catch {
      alert('Failed to delete request.');
    }
  };

  const pending = requests.filter(r => r.status === 'pending');

  return (
    <div style={styles.settingSection}>
      <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
        <i className="bi bi-shield-lock" style={{ color: '#EF4444' }}></i> 
        Password Reset Requests
        <span style={{ fontSize: "12px", fontWeight: 400, color: isDarkMode ? '#94A3B8' : '#64748B', marginLeft: "8px" }}>
          ({pending.length} pending)
        </span>
      </h4>

      {loading ? (
        <div style={{ textAlign: "center", padding: "30px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-arrow-repeat" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
          Loading...
        </div>
      ) : requests.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-check-circle" style={{ fontSize: "48px", display: "block", marginBottom: "12px", color: '#10B981', opacity: 0.5 }}></i>
          <p style={{ fontSize: "16px", fontWeight: 500 }}>No reset requests</p>
          <p style={{ fontSize: "13px" }}>Owners who forget their password will appear here</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {requests.map(req => (
            <div key={req.id} style={{
              padding: "14px 18px",
              borderRadius: "10px",
              background: req.status === 'pending' 
                ? (isDarkMode ? 'rgba(239,68,68,0.08)' : '#FEE2E2')
                : (isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5'),
              border: req.status === 'pending'
                ? `1px solid #EF4444`
                : `1px solid #10B981`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px"
            }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: "14px", color: isDarkMode ? '#F8FAFC' : ink }}>
                  <i className={`bi bi-${req.type === 'password' ? 'key' : 'phone'}`} style={{ marginRight: "6px", color: req.type === 'password' ? '#F59E0B' : '#EC4899' }}></i>
                  {req.type === 'password' ? 'Password' : 'PIN'} Reset
                </div>
                <div style={{ fontSize: "13px", color: isDarkMode ? '#94A3B8' : '#64748B', marginTop: "4px" }}>
                  <strong>{req.restaurantName}</strong> (ID: {req.restaurantId})
                </div>
                <div style={{ fontSize: "11px", color: isDarkMode ? '#64748B' : '#94A3B8', marginTop: "2px" }}>
                  <i className="bi bi-clock"></i> {new Date(req.requestedAt || req.timestamp).toLocaleString()}
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                {req.status === 'pending' ? (
                  <button 
                    onClick={() => resolveRequest(req.id)}
                    style={{ padding: "6px 14px", borderRadius: "6px", border: "none", background: '#10B981', color: "#FFF", fontWeight: 600, cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" }}
                  >
                    <i className="bi bi-check2"></i> Resolve
                  </button>
                ) : (
                  <span style={{ padding: "6px 14px", borderRadius: "6px", background: isDarkMode ? 'rgba(16,185,129,0.15)' : '#D1FAE5', color: '#10B981', fontSize: "12px", fontWeight: 600 }}>
                    <i className="bi bi-check-circle"></i> Resolved
                  </span>
                )}
                <button 
                  onClick={() => deleteRequest(req.id)}
                  style={{ padding: "6px 10px", borderRadius: "6px", border: "none", background: '#EF4444', color: "#FFF", fontSize: "12px", cursor: "pointer" }}
                >
                  <i className="bi bi-trash"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
 function renderMenuManagement() {
 const categories = collectMenuCategories(menuCategories, foods);
 const categoryNames = categories.filter(
   (category) => category !== ALL_MENU_CATEGORIES && category !== UNCATEGORIZED_MENU_CATEGORY
 );

  // Filter foods
 const filteredFoods = filterMenuItemsByCategory(foods, selectedCategory).filter((item) =>
   String(item.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
   String(item.description || "").toLowerCase().includes(searchTerm.toLowerCase())
 );

 const persistCategoryMutation = async (method, body) => {
   setCategoryError("");
   setCategorySaving(true);
   try {
     const response = await dashboardFetch(
       `${API}/api/menu/${encodeURIComponent(restaurantId)}/categories`,
       {
         method,
         headers: authHeaders({ "Content-Type": "application/json" }),
         body: JSON.stringify(body),
       }
     );
     let data;
     try {
       data = await response.json();
     } catch {
       throw new Error("The category response was invalid.");
     }
     if (!response.ok || !data.success || !Array.isArray(data.categories) || !Array.isArray(data.foods)) {
       throw new Error(data.message || "Category change could not be saved.");
     }
     setMenuCategories(data.categories);
     setFoods(data.foods);
     const menuData = {
       restaurantId,
       foods: data.foods,
       categories: data.categories,
       updatedAt: data.updated_at || new Date().toISOString(),
     };
     localStorage.setItem(`menu-${restaurantId}`, JSON.stringify(menuData));
     localStorage.setItem(`menu-backup-${restaurantId}`, JSON.stringify(menuData));
     addNotification("system", "Menu categories updated.");
     return true;
   } catch (error) {
     setCategoryError(error.message || "Category change could not be saved.");
     return false;
   } finally {
     setCategorySaving(false);
   }
 };

 const handleCreateCategory = async () => {
   const name = newCategoryName.trim();
   if (!name) {
     setCategoryError("Enter a category name.");
     return;
   }
   if (name.length > 80 || ["all", "uncategorized"].includes(name.toLowerCase())) {
     setCategoryError("Category names must be 1 to 80 characters and cannot be All or Uncategorized.");
     return;
   }
   if (await persistCategoryMutation("POST", { name })) setNewCategoryName("");
 };

 const handleRenameCategory = async () => {
   const name = editedCategoryName.trim();
   if (!name) {
     setCategoryError("Enter a category name.");
     return;
   }
   if (name.length > 80 || ["all", "uncategorized"].includes(name.toLowerCase())) {
     setCategoryError("Category names must be 1 to 80 characters and cannot be All or Uncategorized.");
     return;
   }
   const oldName = editingCategory;
   if (await persistCategoryMutation("PATCH", { oldName, name })) {
     const replaceCategory = (value) =>
       typeof value === "string" && value.trim().toLowerCase() === oldName.toLowerCase() ? name : value;
     setNewItemData((current) => ({ ...current, category: replaceCategory(current.category) }));
     setEditFormData((current) => ({ ...current, category: replaceCategory(current.category) }));
     setFood((current) => ({ ...current, category: replaceCategory(current.category) }));
     if (selectedCategory === oldName) setSelectedCategory(name);
     setEditingCategory("");
     setEditedCategoryName("");
   }
 };

 const handleDeleteCategory = async (name) => {
   if (!confirm(`Delete "${name}"? Its menu items will be moved to Uncategorized.`)) return;
   if (await persistCategoryMutation("DELETE", { name })) {
     const clearCategory = (value) =>
       typeof value === "string" && value.trim().toLowerCase() === name.toLowerCase() ? "" : value;
     setNewItemData((current) => ({ ...current, category: clearCategory(current.category) }));
     setEditFormData((current) => ({ ...current, category: clearCategory(current.category) }));
     setFood((current) => ({ ...current, category: clearCategory(current.category) }));
     if (selectedCategory === name) setSelectedCategory(ALL_MENU_CATEGORIES);
   }
 };

  const handleAddItem = async () => {
    if (!newItemData.name || !newItemData.price) {
      alert(t('please_enter_name_and_price') || '⚠️ Please enter at least name and price');
      return;
    }

    if (parseFloat(newItemData.price) <= 0) {
      alert(t('price_must_be_greater') || '⚠️ Price must be greater than 0');
      return;
    }

    const newItem = {
      id: Date.now() + Math.random() * 1000,
      name: newItemData.name,
      price: parseFloat(newItemData.price),
      description: newItemData.description || "",
      category: newItemData.category || "",
        image: newItemData.image?.trim() || "",
      modifiers: []
    };

    const updatedFoods = [...foods, newItem];
      const saved = await saveMenuToStorage(updatedFoods);
      if (!saved) return;
    
    setNewItemData({ 
      name: "", 
      price: "", 
      description: "", 
        category: "",
        image: "",
    });
      setShowAddForm(false);
    
    addNotification('system', `✅ "${newItem.name}" ${t('added_to_menu') || 'added to menu!'}`);
  };

  const handleEditClick = (item) => {
    setEditItem(item.id);
    setEditFormData({
      name: item.name,
      price: item.price,
      description: item.description || "",
      category: getMenuItemCategory(item.category) === UNCATEGORIZED_MENU_CATEGORY
        ? ""
        : getMenuItemCategory(item.category),
      image: item.image || "",
    });
  };

  const handleSaveEdit = async () => {
    if (!editFormData.name || !editFormData.price) {
      alert(t('please_enter_name_and_price') || '⚠️ Please enter at least name and price');
      return;
    }

    if (parseFloat(editFormData.price) <= 0) {
      alert(t('price_must_be_greater') || '⚠️ Price must be greater than 0');
      return;
    }

    const updatedFoods = foods.map(item =>
      item.id === editItem
        ? {
            ...item,
            name: editFormData.name,
            price: parseFloat(editFormData.price),
            description: editFormData.description,
            category: editFormData.category || "",
            image: editFormData.image?.trim() || "",
          }
        : item
    );

    const saved = await saveMenuToStorage(updatedFoods);
    if (!saved) return;
    setEditItem(null);
    setEditFormData({ name: "", price: "", description: "", category: "", image: "" });
    addNotification('system', `✅ "${editFormData.name}" ${t('updated') || 'updated!'}`);
  };

  const handleCancelEdit = () => {
    setEditItem(null);
    setEditFormData({ name: "", price: "", description: "", category: "", image: "" });
  };

  const handleDeleteItem = async (id) => {
    const itemToDelete = foods.find(item => item.id === id);
    if (!confirm(`⚠️ ${t('delete_item_confirm') || 'Are you sure you want to delete'} "${itemToDelete?.name}"?`)) return;
    const updatedFoods = foods.filter(item => item.id !== id);
    const saved = await saveMenuToStorage(updatedFoods);
    if (!saved) return;
    addNotification('system', `🗑️ "${itemToDelete?.name}" ${t('deleted_from_menu') || 'deleted from menu'}`);
  };

  const getCategoryEmoji = (category) => {
    const emojis = {
      "Appetizers": "🍤",
      "Soups & Salads": "🥗",
      "Main Courses": "🍖",
      "Pasta & Rice": "🍝",
      "Seafood": "🐟",
      "Vegetarian": "🥦",
      "Desserts": "🍰",
      "Beverages": "🍹",
      "Uncategorized": "📦"
    };
    return emojis[category] || "📦";
  };

  const getCategoryColor = (category) => {
    const colors = {
      "Appetizers": "#F59E0B",
      "Soups & Salads": "#10B981",
      "Main Courses": "#EF4444",
      "Pasta & Rice": "#F97316",
      "Seafood": "#3B82F6",
      "Vegetarian": "#8B5CF6",
      "Desserts": "#EC4899",
      "Beverages": "#06B6D4",
      "Uncategorized": "#6B7280"
    };
    return colors[category] || "#6B7280";
  };

  // Helper: translate a category name for display
  const displayCategory = (cat) => {
    if (cat === "Uncategorized") return t('uncategorized') || 'Uncategorized';
    return cat;
  };

  const formatPrice = (price) => {
    return `ETB ${parseFloat(price).toFixed(2)}`;
  };

  return (
    <div style={styles.card}>
      {/* ===== HEADER ===== */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "16px",
        flexWrap: "wrap",
        gap: "10px"
      }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-menu-app" style={{ marginRight: "8px", color: blue }}></i>
          {t('menu_management') || 'Menu Management'}
          <span style={{
            fontSize: "12px",
            fontWeight: 400,
            color: isDarkMode ? '#94A3B8' : '#64748B',
            marginLeft: "8px"
          }}>
            ({foods.length} {t('items') || 'items'}) • {t('live_to_customer_menu') || 'Live to Customer Menu'}
          </span>
        </h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            style={{
              ...styles.modalBtn,
              ...styles.modalBtnPrimary,
              padding: "8px 16px",
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
            onClick={() => setShowAddForm(!showAddForm)}
          >
            <i className="bi bi-plus-circle"></i>
            {showAddForm ? (t('close') || 'Close') : (t('add_item') || 'Add Item')}
          </button>
        </div>
      </div>

      <section
        aria-label={t('menu_categories') || 'Menu categories'}
        style={{
          padding: "14px",
          marginBottom: "16px",
          borderRadius: "10px",
          border: isDarkMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid #E2E8F0",
          background: isDarkMode ? "rgba(255,255,255,0.02)" : "#FCFCFD",
        }}
      >
        <h4 style={{ fontSize: "14px", margin: "0 0 10px", color: isDarkMode ? "#F8FAFC" : ink }}>
          {t('menu_categories') || 'Menu Categories'}
        </h4>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            style={{ ...styles.modalInput, marginBottom: 0, flex: "1 1 220px" }}
            aria-label="New category name"
            placeholder={t('category_name') || 'Category name'}
            value={newCategoryName}
            maxLength={80}
            disabled={categorySaving}
            onChange={(event) => {
              setNewCategoryName(event.target.value);
              setCategoryError("");
            }}
          />
          <button
            type="button"
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }}
            disabled={categorySaving}
            onClick={handleCreateCategory}
          >
            {categorySaving ? (t('saving') || 'Saving…') : (t('add_category') || 'Add Category')}
          </button>
        </div>
        {categoryError && <p role="alert" style={{ color: red, margin: "8px 0 0", fontSize: "13px" }}>{categoryError}</p>}
        <div style={{ display: "grid", gap: "8px", marginTop: "12px" }}>
          {categoryNames.length === 0 && (
            <p style={{ margin: 0, color: isDarkMode ? "#94A3B8" : "#64748B", fontSize: "13px" }}>
              {t('no_categories_yet') || 'No categories yet.'}
            </p>
          )}
          {categoryNames.map((category) => (
            <div key={category} style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              {editingCategory === category ? (
                <>
                  <input
                    style={{ ...styles.modalInput, marginBottom: 0, flex: "1 1 200px" }}
                    aria-label={`Rename ${category}`}
                    value={editedCategoryName}
                    maxLength={80}
                    disabled={categorySaving}
                    onChange={(event) => setEditedCategoryName(event.target.value)}
                  />
                  <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} disabled={categorySaving} onClick={handleRenameCategory}>
                    {t('save') || 'Save'}
                  </button>
                  <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} disabled={categorySaving} onClick={() => {
                    setEditingCategory("");
                    setEditedCategoryName("");
                    setCategoryError("");
                  }}>
                    {t('cancel') || 'Cancel'}
                  </button>
                </>
              ) : (
                <>
                  <span style={{ flex: "1 1 200px", color: isDarkMode ? "#F8FAFC" : ink }}>
                    {category}
                    <small style={{ marginLeft: "8px", color: isDarkMode ? "#94A3B8" : "#64748B" }}>
                      {foods.filter((foodItem) => getMenuItemCategory(foodItem.category) === category).length} {t('items') || 'items'}
                    </small>
                  </span>
                  <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} disabled={categorySaving} onClick={() => {
                    setEditingCategory(category);
                    setEditedCategoryName(category);
                    setCategoryError("");
                  }}>
                    {t('rename') || 'Rename'}
                  </button>
                  <button type="button" style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, color: red }} disabled={categorySaving} onClick={() => handleDeleteCategory(category)}>
                    {t('delete') || 'Delete'}
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ===== ADD FORM ===== */}
      {showAddForm && (
        <div style={{
          padding: "16px",
          borderRadius: "12px",
          background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
          border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
          marginBottom: "16px",
          animation: "fadeIn 0.3s ease"
        }}>
          <h4 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "12px", color: isDarkMode ? '#F8FAFC' : ink }}>
            <i className="bi bi-plus-circle" style={{ color: green }}></i> {t('add_new_menu_item') || 'Add New Menu Item'}
          </h4>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: "10px"
          }}>
            <input
              style={styles.modalInput}
              placeholder={t('item_name_placeholder') || 'Item name *'}
              value={newItemData.name}
              onChange={(e) => setNewItemData({ ...newItemData, name: e.target.value })}
            />
            <input
              style={styles.modalInput}
              placeholder={t('price_placeholder') || 'Price (ETB) *'}
              type="number"
              step="0.01"
              min="0"
              value={newItemData.price}
              onChange={(e) => setNewItemData({ ...newItemData, price: e.target.value })}
            />
                <select
              style={styles.modalInput}
              value={newItemData.category}
              onChange={(e) => setNewItemData({ ...newItemData, category: e.target.value })}
                >
                  <option value="">{t('uncategorized') || 'Uncategorized'}</option>
                  {categoryNames.map((category) => (
                    <option key={category} value={category}>{category}</option>
              ))}
                </select>
            <textarea
              style={{ ...styles.modalInput, gridColumn: "span 2", minHeight: "60px", resize: "vertical" }}
              placeholder={t('description_optional') || 'Description (optional)'}
              value={newItemData.description}
              onChange={(e) => setNewItemData({ ...newItemData, description: e.target.value })}
            />
            <input
              style={{ ...styles.modalInput, gridColumn: "span 2" }}
              type="url"
              placeholder="Photo URL (optional)"
              value={newItemData.image}
              onChange={(e) => setNewItemData({ ...newItemData, image: e.target.value })}
            />
          </div>
          <div style={{ display: "flex", gap: "8px", marginTop: "12px", justifyContent: "flex-end" }}>
            <button
              style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }}
              onClick={() => setShowAddForm(false)}
            >
              {t('cancel') || 'Cancel'}
            </button>
            <button
              style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }}
              onClick={handleAddItem}
            >
              <i className="bi bi-check2"></i> {t('add_to_menu') || 'Add to Menu'}
            </button>
          </div>
        </div>
      )}

      {/* ===== SEARCH & FILTER ===== */}
      <div style={{
        display: "flex",
        gap: "10px",
        marginBottom: "16px",
        flexWrap: "wrap"
      }}>
        <div style={{ flex: 1, minWidth: "200px", position: "relative" }}>
          <i className="bi bi-search" style={{
            position: "absolute",
            left: "12px",
            top: "50%",
            transform: "translateY(-50%)",
            color: isDarkMode ? '#94A3B8' : '#64748B'
          }}></i>
          <input
            style={{
              width: "100%",
              padding: "8px 12px 8px 36px",
              borderRadius: "8px",
              border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F8FAFC",
              color: isDarkMode ? '#F8FAFC' : ink,
              fontSize: "13px",
              outline: "none"
            }}
            placeholder={t('search_menu_items') || 'Search menu items...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F8FAFC",
            color: isDarkMode ? '#F8FAFC' : ink,
            fontSize: "13px",
            outline: "none"
          }}
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          {categories.map(cat => (
            <option key={cat} value={cat}>
              {cat === "All" ? (t('all') || 'All') : displayCategory(cat)}
            </option>
          ))}
        </select>
      </div>

      {/* ===== MENU ITEMS LIST ===== */}
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={{ ...styles.th, width: "18%" }}>{t('item') || 'Item'}</th>
              <th style={{ ...styles.th, width: "15%" }}>{t('category') || 'Category'}</th>
              <th style={{ ...styles.th, width: "12%" }}>{t('price') || 'Price (ETB)'}</th>
              <th style={{ ...styles.th, width: "30%" }}>{t('description') || 'Description'}</th>
              <th style={{ ...styles.th, width: "25%" }}>{t('actions') || 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {filteredFoods.length === 0 ? (
              <tr>
                <td colSpan="5" style={{
                  textAlign: "center",
                  padding: "40px",
                  color: isDarkMode ? '#94A3B8' : '#64748B'
                }}>
                  <i className="bi bi-emoji-frown" style={{ fontSize: "24px", display: "block", marginBottom: "8px" }}></i>
                  {t('no_menu_items_found') || 'No menu items found. Click "Add Item" to create one!'}
                </td>
              </tr>
            ) : (
              filteredFoods.map((item) => {
                const descriptionLines = splitTextIntoLines(item.description || "", 40);
                const itemCategory = getMenuItemCategory(item.category);
                return (
                  <tr key={item.id} style={styles.tr}>
                    <td style={styles.td}>
                      {editItem === item.id ? (
                        <input
                          style={{ ...styles.modalInput, marginBottom: 0, padding: "4px 8px", fontSize: "12px", width: "100%" }}
                          value={editFormData.name}
                          onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                        />
                      ) : (
                        <span style={{ fontWeight: 500 }}>{item.name}</span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {editItem === item.id ? (
                        <select
                          style={{ ...styles.modalInput, marginBottom: 0, padding: "4px 8px", fontSize: "12px", width: "100%" }}
                          value={editFormData.category}
                          onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                        >
                          <option value="">{t('uncategorized') || 'Uncategorized'}</option>
                          {categoryNames.map((category) => (
                            <option key={category} value={category}>{category}</option>
                          ))}
                        </select>
                      ) : (
                        <span style={{
                          padding: "2px 10px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: 500,
                          background: isDarkMode ? `${getCategoryColor(itemCategory)}20` : `${getCategoryColor(itemCategory)}15`,
                          color: getCategoryColor(itemCategory)
                        }}>
                          {getCategoryEmoji(itemCategory)} {displayCategory(itemCategory)}
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {editItem === item.id ? (
                        <input
                          style={{ ...styles.modalInput, marginBottom: 0, padding: "4px 8px", fontSize: "12px", width: "80px" }}
                          type="number"
                          step="0.01"
                          min="0"
                          value={editFormData.price}
                          onChange={(e) => setEditFormData({ ...editFormData, price: e.target.value })}
                        />
                      ) : (
                        <span style={{ fontWeight: 600, color: ember }}>
                          {formatPrice(item.price)}
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {editItem === item.id ? (
                        <textarea
                          style={{ ...styles.modalInput, marginBottom: 0, padding: "4px 8px", fontSize: "12px", width: "100%", minHeight: "50px", resize: "vertical" }}
                          value={editFormData.description}
                          onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                        />
                      ) : (
                        <div style={{ 
                          fontSize: "12px", 
                          color: isDarkMode ? '#94A3B8' : '#64748B',
                          lineHeight: "1.4",
                          wordWrap: "break-word",
                          whiteSpace: "pre-wrap"
                        }}>
                          {item.description ? (
                            descriptionLines.map((line, idx) => (
                              <div key={idx} style={{ marginBottom: "1px" }}>
                                {line}
                              </div>
                            ))
                          ) : (
                            <span style={{ opacity: 0.5 }}>—</span>
                          )}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {editItem === item.id ? (
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                          <input
                            style={{ ...styles.modalInput, marginBottom: 0, padding: "4px 8px", fontSize: "12px", width: "100%" }}
                            type="url"
                            aria-label={`Photo URL for ${item.name}`}
                            placeholder="Photo URL"
                            value={editFormData.image}
                            onChange={(e) => setEditFormData({ ...editFormData, image: e.target.value })}
                          />
                          <button
                            style={{
                              padding: "4px 12px",
                              borderRadius: "4px",
                              border: "none",
                              background: green,
                              color: "#FFF",
                              fontSize: "11px",
                              cursor: "pointer"
                            }}
                            onClick={handleSaveEdit}
                          >
                            <i className="bi bi-check2"></i> {t('save') || 'Save'}
                          </button>
                          <button
                            style={{
                              padding: "4px 12px",
                              borderRadius: "4px",
                              border: "none",
                              background: isDarkMode ? '#334155' : '#CBD5E1',
                              color: isDarkMode ? '#F8FAFC' : ink,
                              fontSize: "11px",
                              cursor: "pointer"
                            }}
                            onClick={handleCancelEdit}
                          >
                            {t('cancel') || 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                          <button
                            style={{
                              padding: "4px 10px",
                              borderRadius: "4px",
                              border: "none",
                              background: blue,
                              color: "#FFF",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "3px"
                            }}
                            onClick={() => handleEditClick(item)}
                          >
                            <i className="bi bi-pencil"></i> {t('edit') || 'Edit'}
                          </button>
                          <button
                            style={{
                              padding: "4px 10px",
                              borderRadius: "4px",
                              border: "none",
                              background: red,
                              color: "#FFF",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "3px"
                            }}
                            onClick={() => handleDeleteItem(item.id)}
                          >
                            <i className="bi bi-trash"></i> {t('delete') || 'Delete'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ===== STATS ===== */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: "16px",
        paddingTop: "12px",
        borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
        flexWrap: "wrap",
        gap: "8px"
      }}>
        <div style={{
          display: "flex",
          gap: "16px",
          flexWrap: "wrap"
        }}>
          <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <strong>{t('total') || 'Total'}:</strong> {foods.length} {t('items') || 'items'}
          </span>
          <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <strong>{t('showing') || 'Showing'}:</strong> {filteredFoods.length} {t('items') || 'items'}
          </span>
          <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <strong>{t('categories') || 'Categories'}:</strong> {categories.length - 1}
          </span>
        </div>
        <div style={{
          padding: "6px 14px",
          borderRadius: "20px",
          background: isDarkMode ? 'rgba(16,185,129,0.15)' : '#D1FAE5',
          border: isDarkMode ? '1px solid rgba(16,185,129,0.2)' : '1px solid #A7F3D0',
          display: "flex",
          alignItems: "center",
          gap: "6px"
        }}>
          <i className="bi bi-check-circle-fill" style={{ color: green }}></i>
          <span style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('live_to_customer_menu') || 'Live to Customer Menu'}
          </span>
        </div>
      </div>

      <datalist id="editCategories">
        {categories.filter(c => c !== "All").map(cat => (
          <option key={cat} value={cat} />
        ))}
      </datalist>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        td {
          word-wrap: break-word;
          max-width: 200px;
        }
      `}</style>
    </div>
  );
}
 function renderAttendance() {
  const activeRecords = attendanceRecords;
  return (
    <div style={styles.card}>
      {/* ===== HEADER ===== */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-clock-history" style={{ marginRight: "8px", color: blue }}></i> 
          {t('attendance')} ({activeRecords.length} {t('active')})
        </h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnPrimary, padding: "6px 14px", fontSize: "12px" }}
            onClick={() => {
              const attendanceUrl = `${getAppOrigin()}/attendance/checkin/${restaurantId}`;
              navigator.clipboard.writeText(attendanceUrl);
              addNotification('system', t('attendance_link_copied'));
            }}
          >
            <i className="bi bi-clipboard"></i> {t('copy_link')}
          </button>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, padding: "6px 14px", fontSize: "12px" }}
            onClick={() => {
              const url = `${getAppOrigin()}/attendance/checkin/${restaurantId}`;
              window.open(url, '_blank');
            }}
          >
            <i className="bi bi-box-arrow-up-right"></i> {t('open_checkin')}
          </button>
        </div>
      </div>
      
      {/* ===== AUTO-DELETE INFO BANNER ===== */}
      <div style={{ 
        padding: "8px 12px", 
        borderRadius: "8px", 
        background: isDarkMode ? 'rgba(239,68,68,0.08)' : '#FEE2E2',
        border: isDarkMode ? '1px solid rgba(239,68,68,0.2)' : '1px solid #FCA5A5',
        marginBottom: "16px",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontSize: "12px",
        color: '#EF4444'
      }}>
        <i className="bi bi-clock"></i>
        <span>{t('photos_auto_delete_24h')}</span>
        <span style={{ marginLeft: "auto", fontSize: "10px", background: isDarkMode ? 'rgba(239,68,68,0.2)' : '#FEE2E2', padding: "2px 8px", borderRadius: "12px" }}>
          {t('active')}: {activeRecords.length}
        </span>
      </div>
      
      {/* ===== RECORDS LIST ===== */}
      {activeRecords.length === 0 ? (
        <div style={{ 
          textAlign: "center", 
          padding: "40px 20px",
          color: isDarkMode ? '#94A3B8' : '#64748B'
        }}>
          <i className="bi bi-clock" style={{ fontSize: "36px", display: "block", marginBottom: "8px", opacity: 0.5 }}></i>
          <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_active_checkins')}</p>
          <p style={{ fontSize: "13px" }}>{t('staff_checkins_appear')}</p>
          <p style={{ fontSize: "12px", marginTop: "4px", color: '#EF4444' }}>
            <i className="bi bi-trash"></i> {t('photos_auto_delete_24h')}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "500px", overflowY: "auto" }}>
          {activeRecords.map((record, index) => {
            // ===== SAFE TIMER (no crash if no expiresAt) =====
            const expiresAt = record.photoExpiresAt 
              || (record.timestamp ? new Date(record.timestamp).getTime() + 24 * 60 * 60 * 1000 : Date.now());
            const msLeft = expiresAt - Date.now();
            const timeLeft = Math.max(0, Math.round(msLeft / (1000 * 60 * 60)));
            
            const hasPhoto = !!record.photo;
            const photoExpired = record.photoDeleted || (!hasPhoto && record.timestamp);

            return (
              <div 
                key={record.id || index} 
                style={{ 
                  display: "flex", 
                  alignItems: "center",
                  gap: "14px",
                  padding: "14px 18px",
                  background: isDarkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                  borderRadius: "12px",
                  border: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
                  transition: "all 0.2s ease",
                  opacity: timeLeft < 1 ? 0.6 : 1
                }}
              >
                {/* Photo / Avatar */}
                <div 
                  style={{ 
                    width: "52px", 
                    height: "52px", 
                    borderRadius: "50%", 
                    overflow: "hidden",
                    flexShrink: 0,
                    cursor: hasPhoto ? "pointer" : "default",
                    border: `2px solid ${hasPhoto ? green : '#94A3B8'}`,
                    position: "relative"
                  }}
                  onClick={() => {
                    if (record.photo) {
                      setSelectedAttendancePhoto(record.photo);
                      setShowAttendancePhoto(true);
                    }
                  }}
                >
                  {record.photo ? (
                    <img 
                      src={record.photo} 
                      alt={record.staffName} 
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      onError={(e) => {
                        e.target.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52"><circle cx="26" cy="26" r="26" fill="%23E2E8F0"/><text x="26" y="32" text-anchor="middle" font-size="24" fill="%2364748B">👤</text></svg>';
                      }}
                    />
                  ) : (
                    <div style={{ 
                      width: "100%", 
                      height: "100%", 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "center",
                      background: isDarkMode ? '#334155' : '#E2E8F0',
                      fontSize: "24px"
                    }}>
                      <i className="bi bi-person"></i>
                    </div>
                  )}
                  {record.photo && (
                    <div style={{
                      position: "absolute",
                      bottom: 0,
                      right: 0,
                      background: "#10B981",
                      borderRadius: "50%",
                      width: "14px",
                      height: "14px",
                      border: "2px solid #fff"
                    }}></div>
                  )}
                </div>
                
                {/* Name + Role + Time */}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: "14px", color: isDarkMode ? '#F8FAFC' : ink }}>
                    {record.staffName || 'Unknown'}
                  </div>
                  <div style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                    {record.staffRole || 'Staff'} • {record.time || record.checkInTime || t('just_now')}
                  </div>
                  {hasPhoto && (
                    <div style={{ fontSize: "11px", color: '#10B981', marginTop: "2px" }}>
                      <i className="bi bi-check-circle"></i> {t('photo_captured')}
                    </div>
                  )}
                  {photoExpired && !hasPhoto && (
                    <div style={{ fontSize: "11px", color: '#94A3B8', marginTop: "2px" }}>
                      <i className="bi bi-image"></i> Photo archived
                    </div>
                  )}
                </div>
                
                {/* Status + Timer */}
                <div style={{ 
                  fontSize: "11px", 
                  color: isDarkMode ? '#94A3B8' : '#64748B',
                  textAlign: "right"
                }}>
                  <span style={{ 
                    display: "inline-block",
                    padding: "2px 10px",
                    borderRadius: "12px",
                    background: isDarkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5',
                    color: '#10B981',
                    fontSize: "10px",
                    fontWeight: 600
                  }}>
                    {t(record.status?.toLowerCase() || 'present')}
                  </span>
                  {hasPhoto && (
                    <div style={{ 
                      fontSize: "9px", 
                      marginTop: "2px",
                      color: timeLeft < 1 ? '#EF4444' : timeLeft < 2 ? '#F59E0B' : '#94A3B8'
                    }}>
                      {timeLeft < 1 
                        ? `⚠️ ${t('expiring_soon')}` 
                        : `${timeLeft}h ${t('left')}`}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {/* ===== PHOTO PREVIEW MODAL ===== */}
      {showAttendancePhoto && selectedAttendancePhoto && (
        <div style={styles.modalOverlay} onClick={() => setShowAttendancePhoto(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                <i className="bi bi-image" style={{ marginRight: "8px" }}></i> {t('staff_photo')}
              </h3>
              <button style={styles.modalClose} onClick={() => setShowAttendancePhoto(false)}>✕</button>
            </div>
            <img 
              src={selectedAttendancePhoto} 
              alt={t('staff')} 
              style={{ width: "100%", borderRadius: "8px" }} 
            />
          </div>
        </div>
      )}
    </div>
  );
}
  
 function renderPayroll() {
  const [year, month] = payrollMonth.split('-').map(Number);
  const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
  
  const safePayrollData = Array.isArray(payrollData) ? payrollData : [];
  
  const totalPay = safePayrollData.reduce((sum, p) => sum + (p?.finalPay || 0), 0);
  const totalPresent = safePayrollData.reduce((sum, p) => sum + (p?.daysPresent || 0), 0);
  const totalAbsent = safePayrollData.reduce((sum, p) => sum + (p?.daysAbsent || 0), 0);
  const totalStaff = safePayrollData.length;
  const totalWorkingDays = safePayrollData.length > 0 ? (safePayrollData[0]?.workingDays || 0) : 0;

  return (
    <div style={styles.card}>
      {/* ===== HEADER ===== */}
      <div style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        marginBottom: "16px", 
        flexWrap: "wrap", 
        gap: "10px" 
      }}>
        <h3 style={styles.cardTitle}>
          <i className="bi bi-wallet2" style={{ marginRight: "8px", color: blue }}></i> 
          {t('payroll') || 'Payroll'} ({totalStaff} {t('staff') || 'Staff'})
          <span style={{ fontSize: "12px", fontWeight: 400, color: isDarkMode ? '#94A3B8' : '#64748B', marginLeft: "8px" }}>
            {monthName} {year} • {totalWorkingDays} {t('working_days') || 'Working Days'}
          </span>
        </h3>
        
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="month"
            value={payrollMonth}
            onChange={(e) => setPayrollMonth(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
              color: isDarkMode ? '#F8FAFC' : ink,
              fontSize: "13px",
              outline: "none"
            }}
          />
          <button
            onClick={calculatePayroll}
            disabled={isPayrollCalculating}
            style={{
              padding: "6px 16px",
              borderRadius: "6px",
              border: "none",
              background: `linear-gradient(135deg, ${blue}, ${blueDark})`,
              color: "#FFF",
              fontWeight: 600,
              cursor: isPayrollCalculating ? 'default' : 'pointer',
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              opacity: isPayrollCalculating ? 0.6 : 1
            }}
          >
            <i className={`bi bi-${isPayrollCalculating ? 'arrow-repeat spin' : 'calculator'}`}></i>
            {isPayrollCalculating ? (t('calculating') || 'Calculating...') : (t('calculate_payroll') || 'Calculate Payroll')}
          </button>
          <button
            onClick={exportPayrollCSV}
            style={{
              padding: "6px 16px",
              borderRadius: "6px",
              border: "none",
              background: `linear-gradient(135deg, #10B981, #059669)`,
              color: "#FFF",
              fontWeight: 600,
              cursor: "pointer",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <i className="bi bi-download"></i> {t('export_csv') || 'Export CSV'}
          </button>
        </div>
      </div>

      {/* ===== HOW PAYMENT WORKS ===== */}
      <div style={{ 
        padding: "10px 16px", 
        borderRadius: "8px", 
        marginBottom: "16px",
        background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
        border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`,
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flexWrap: "wrap"
      }}>
        <i className="bi bi-shield-check" style={{ color: green, fontSize: "20px" }}></i>
        <span style={{ fontSize: "13px", color: isDarkMode ? '#F8FAFC' : ink }}>
          <strong>💰 {t('simple_payment_title') || 'Simple Payment'}:</strong>{' '}
          {t('pay_equals') || 'Pay'} = <strong>{t('present_days') || 'Days Present'}</strong> × <strong>{t('daily_rate') || 'Daily Rate'}</strong>
          <span style={{ display: "block", fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B', marginTop: "2px" }}>
            {t('only_days_worked') || 'Only days worked are counted. No pay for absent days.'}
          </span>
        </span>
      </div>

      {/* ===== SUMMARY CARDS ===== */}
      {safePayrollData.length > 0 && (
        <div style={{ 
          display: "grid", 
          gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", 
          gap: "12px", 
          marginBottom: "16px" 
        }}>
          <div style={{ 
            padding: "10px", 
            borderRadius: "8px", 
            textAlign: "center", 
            background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5', 
            border: isDarkMode ? '1px solid rgba(16,185,129,0.2)' : '1px solid #A7F3D0' 
          }}>
            <div style={{ fontSize: "9px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_staff') || 'Total Staff'}</div>
            <div style={{ fontSize: "18px", fontWeight: 700, color: green }}>{totalStaff}</div>
          </div>
          <div style={{ 
            padding: "10px", 
            borderRadius: "8px", 
            textAlign: "center", 
            background: isDarkMode ? 'rgba(59,130,246,0.08)' : '#DBEAFE', 
            border: isDarkMode ? '1px solid rgba(59,130,246,0.2)' : '1px solid #93C5FD' 
          }}>
            <div style={{ fontSize: "9px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_payroll') || 'Total Payroll'}</div>
            <div style={{ fontSize: "18px", fontWeight: 700, color: blue }}>ETB {totalPay.toFixed(2)}</div>
          </div>
          <div style={{ 
            padding: "10px", 
            borderRadius: "8px", 
            textAlign: "center", 
            background: isDarkMode ? 'rgba(139,92,246,0.08)' : '#EDE9FE', 
            border: isDarkMode ? '1px solid rgba(139,92,246,0.2)' : '1px solid #C4B5FD' 
          }}>
            <div style={{ fontSize: "9px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>{t('total_present_days') || 'Total Present Days'}</div>
            <div style={{ fontSize: "18px", fontWeight: 700, color: purple }}>{totalPresent}</div>
          </div>
        </div>
      )}

      {/* ===== PAYROLL TABLE ===== */}
      {safePayrollData.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          <i className="bi bi-people" style={{ fontSize: "36px", display: "block", marginBottom: "8px", opacity: 0.5 }}></i>
          <p style={{ fontSize: "16px", fontWeight: 500 }}>{t('no_staff_found') || 'No staff found'}</p>
          <p style={{ fontSize: "13px" }}>{t('add_staff_and_calculate') || 'Add staff members and calculate payroll'}</p>
          <button
            onClick={calculatePayroll}
            style={{
              marginTop: "12px",
              padding: "8px 20px",
              borderRadius: "6px",
              border: "none",
              background: blue,
              color: "#FFF",
              cursor: "pointer",
              fontSize: "13px"
            }}
          >
            <i className="bi bi-calculator"></i> {t('calculate_payroll') || 'Calculate Payroll'}
          </button>
        </div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>{t('staff_name') || 'Staff Name'}</th>
                <th style={styles.th}>{t('role') || 'Role'}</th>
                <th style={styles.th}>{t('daily_rate') || 'Daily Rate'}</th>
                <th style={styles.th}>{t('present_days') || 'Present Days'}</th>
                <th style={styles.th}>{t('absent_days') || 'Absent Days'}</th>
                <th style={styles.th}>{t('total_pay') || 'Total Pay'}</th>
                <th style={styles.th}>{t('actions') || 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {safePayrollData.map((p, index) => {
                const safeP = {
                  id: p?.id || `unknown-${index}`,
                  name: p?.name || (t('unknown_staff') || 'Unknown Staff'),
                  role: p?.role || (t('unknown_role') || 'Unknown Role'),
                  dailyRate: p?.dailyRate || 0,
                  daysPresent: p?.daysPresent || 0,
                  daysAbsent: p?.daysAbsent || 0,
                  finalPay: p?.finalPay || 0,
                  attendancePercentage: p?.attendancePercentage || 0,
                  workingDays: p?.workingDays || 0,
                };
                
                return (
                  <tr key={safeP.id} style={styles.tr}>
                    <td style={styles.td}>
                      <span style={{ fontWeight: 500 }}>{safeP.name}</span>
                    </td>
                    <td style={styles.td}>{safeP.role}</td>
                    <td style={styles.td}>
                      <span style={{ fontWeight: 600, color: ember, fontSize: "14px" }}>
                        ETB {safeP.dailyRate.toFixed(2)}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span style={{ color: green, fontWeight: 600, fontSize: "18px" }}>
                        {safeP.daysPresent}
                      </span>
                      <span style={{ fontSize: "10px", color: isDarkMode ? '#94A3B8' : '#64748B', display: "block" }}>
                        ({safeP.attendancePercentage.toFixed(0)}%)
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span style={{ color: red }}>{safeP.daysAbsent}</span>
                    </td>
                    <td style={styles.td}>
                      <div>
                        <span style={{ fontWeight: 700, color: blue, fontSize: "16px" }}>
                          ETB {safeP.finalPay.toFixed(2)}
                        </span>
                        <span style={{ fontSize: "10px", color: isDarkMode ? '#94A3B8' : '#64748B', display: "block" }}>
                          {safeP.daysPresent} × ETB {safeP.dailyRate.toFixed(2)}
                        </span>
                      </div>
                    </td>
                    <td style={styles.td}>
                      <button
                        onClick={() => {
                          setSelectedStaffPayroll(safeP);
                          setShowPayrollDetails(true);
                        }}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "4px",
                          border: "none",
                          background: purple,
                          color: "#FFF",
                          fontSize: "10px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "3px"
                        }}
                      >
                        <i className="bi bi-eye"></i> {t('view') || 'View'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ 
                borderTop: `2px solid ${isDarkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0'}`,
                fontWeight: 700
              }}>
                <td style={{ ...styles.td, fontWeight: 700 }} colSpan="2">{t('total') || 'TOTAL'}</td>
                <td style={{ ...styles.td, fontWeight: 700 }}></td>
                <td style={{ ...styles.td, fontWeight: 700, color: green }}>{totalPresent}</td>
                <td style={{ ...styles.td, fontWeight: 700, color: red }}>{totalAbsent}</td>
                <td style={{ ...styles.td, fontWeight: 700, color: blue, fontSize: "16px" }}>
                  ETB {totalPay.toFixed(2)}
                </td>
                <td style={styles.td}></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* ===== STAFF DETAILS MODAL ===== */}
      {showPayrollDetails && selectedStaffPayroll && (
        <div style={styles.modalOverlay} onClick={() => setShowPayrollDetails(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                <i className="bi bi-person" style={{ marginRight: "8px", color: blue }}></i>
                {selectedStaffPayroll?.name || (t('staff') || 'Staff')} - {t('attendance_details') || 'Attendance Details'}
              </h3>
              <button style={styles.modalClose} onClick={() => setShowPayrollDetails(false)}>✕</button>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <p><strong>{t('role') || 'Role'}:</strong> {selectedStaffPayroll?.role || 'N/A'}</p>
              <p><strong>{t('daily_rate') || 'Daily Rate'}:</strong> <span style={{ fontWeight: 600, color: ember }}>ETB {(selectedStaffPayroll?.dailyRate || 0).toFixed(2)}</span></p>
              <p><strong>{t('working_days') || 'Working Days'}:</strong> {selectedStaffPayroll?.workingDays || 0}</p>
              <p><strong>{t('present_days') || 'Days Present'}:</strong> <span style={{ color: green, fontWeight: 600, fontSize: "18px" }}>{selectedStaffPayroll?.daysPresent || 0}</span></p>
              <p><strong>{t('absent_days') || 'Days Absent'}:</strong> <span style={{ color: red, fontWeight: 600 }}>{selectedStaffPayroll?.daysAbsent || 0}</span></p>
              <p><strong>{t('attendance') || 'Attendance'}:</strong> {(selectedStaffPayroll?.attendancePercentage || 0).toFixed(1)}%</p>
              <p><strong>{t('total_pay') || 'Total Pay'}:</strong> <span style={{ fontWeight: 700, color: blue, fontSize: "20px" }}>ETB {(selectedStaffPayroll?.finalPay || 0).toFixed(2)}</span></p>
              <p style={{ fontSize: "12px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                ({selectedStaffPayroll?.daysPresent || 0} {t('days') || 'days'} × ETB {(selectedStaffPayroll?.dailyRate || 0).toFixed(2)})
              </p>
            </div>
            
            {selectedStaffPayroll?.attendance && selectedStaffPayroll.attendance.length > 0 && (
              <div>
                <h4 style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px" }}>
                  <i className="bi bi-clock-history"></i> {t('checkin_records') || 'Check-in Records'} ({selectedStaffPayroll.attendance.length})
                </h4>
                <div style={{ maxHeight: "150px", overflowY: "auto" }}>
                  {selectedStaffPayroll.attendance.map((record, idx) => (
                    <div key={idx} style={{
                      padding: "6px 10px",
                      borderBottom: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
                      fontSize: "12px",
                      display: "flex",
                      justifyContent: "space-between"
                    }}>
                      <span>{new Date(record.timestamp).toLocaleDateString()}</span>
                      <span style={{ color: green }}>✅ {new Date(record.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div style={styles.modalActions}>
              <button
                style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }}
                onClick={() => setShowPayrollDetails(false)}
              >
                {t('close') || 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
// ===== LOAD RESET REQUESTS =====
useEffect(() => {
  if (!isAdmin) return undefined;
  const fetchRequests = () => {
    dashboardFetch(`${API}/api/reset-requests`, { headers: authHeaders() })
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : (data.requests || []);
        setResetRequests(list);
        setResetRequestsLoading(false);
      })
      .catch(e => {
        console.warn("Reset requests fetch failed:", e);
        setResetRequestsLoading(false);
      });
  };
  fetchRequests();
  const interval = setInterval(fetchRequests, 5000);
  return () => clearInterval(interval);
}, [API, isAdmin, dashboardFetch]);
function renderWaiterCalls() {
  return (
    <WaiterReports
      restaurantId={restaurantId}
      isDarkMode={isDarkMode}
    />
  );
}
// Helper component for waiter call items


// Helper component for waiter call items

 
 const renderSettings = () => {
  const settingsTabs = [
    { key: 'profile', icon: 'bi-person', label: t('profile') || 'Profile' },
   { key: 'service-mode', icon: 'bi-diagram-3', label: 'Restaurant Service Mode' },
    ...(isAdmin ? [{ key: 'Reset Requests', icon: 'bi-shield-lock', label: 'Reset Requests' }] : []),
    { key: 'security', icon: 'bi-shield-lock', label: t('security') || 'Security' },
    { key: 'business', icon: 'bi-calculator', label: t('business') || 'Business' },
  ];

  return (
    <div style={styles.settingsContainer}>
      <div style={styles.settingsHeader}>
        <h2 style={{ ...styles.settingsTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
          <i className="bi bi-gear-fill" style={{ color: blue }}></i> 
          {t('settings') || 'Settings'}
        </h2>
        <div style={styles.settingsActions}>
          {/* Logout button removed */}
        </div>
      </div>

      <div style={styles.settingsTabs}>
        {settingsTabs.map((tab) => (
          <button
            key={tab.key}
            style={{
              ...styles.settingsTab,
              ...(activeSettingsTab === tab.key ? styles.settingsTabActive : {}),
              color: activeSettingsTab === tab.key ? '#D4AF7A' : (isDarkMode ? '#94A3B8' : '#64748B'),
              background: activeSettingsTab === tab.key ? (isDarkMode ? 'rgba(212,175,122,0.12)' : 'rgba(212,175,122,0.08)') : 'transparent',
            }}
            onClick={() => setActiveSettingsTab(tab.key)}
          >
            <i className={tab.icon}></i> {tab.label}
          </button>
        ))}
      </div>

      <div style={styles.settingsContent}>
        {activeSettingsTab === 'profile' && renderProfileTab()}
        {activeSettingsTab === 'service-mode' && renderServiceModeTab()}
        {isAdmin && activeSettingsTab === 'Reset Requests' && renderResetRequests()}
        {activeSettingsTab === 'security' && renderSecurityTab()}
        {activeSettingsTab === 'business' && renderBusinessTab()}
      </div>
    </div>
  );
};

const renderServiceModeTab = () => {
 const currentMode = restaurant?.serviceMode || restaurant?.service_mode || editSettingsData.serviceMode || 'waiter';
 const saveServiceMode = async (serviceMode) => {
   setEditSettingsData((previous) => ({ ...previous, serviceMode }));
   try {
     const res = await dashboardFetch(`${API}/api/restaurants/${restaurantId}`, {
       method: "PUT",
       headers: authHeaders({ "Content-Type": "application/json" }),
       body: JSON.stringify({ serviceMode }),
     });
     const data = await res.json();
     if (!res.ok || !data.success) throw new Error(data.message || "Could not save service mode.");
     const updated = { ...(restaurant || {}), ...(data.restaurant || {}), serviceMode };
     setRestaurant(updated);
     const restaurants = JSON.parse(localStorage.getItem("restaurants") || "[]");
     localStorage.setItem("restaurants", JSON.stringify([
       ...restaurants.filter((item) => String(item.id) !== String(restaurantId)),
       updated,
     ]));
     addNotification('system', `✅ Service mode changed to ${serviceMode === 'self_service' ? 'Self-Service' : 'Restaurant with Waiters'}.`);
   } catch (err) {
     addNotification('system', `⚠️ ${err.message}`);
   }
 };

 return (
   <div style={styles.settingSection}>
     <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
       <i className="bi bi-diagram-3" style={{ color: blue }}></i> Restaurant Service Mode
     </h4>
     <p style={{ ...styles.sectionDesc, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
       Choose how customers order and receive their food. This setting applies only to this restaurant.
     </p>
     <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
       {[
         {
           value: 'self_service',
           title: 'Self-Service / Waiterless',
           description: 'Customers order from the QR menu and collect food when it is ready.',
           icon: 'bi-shop',
         },
         {
           value: 'waiter',
           title: 'Restaurant with Waiters',
           description: 'Customers can call waiters, and staff can manage table service.',
           icon: 'bi-person-badge',
         },
       ].map((option) => (
         <button
           key={option.value}
           type="button"
           onClick={() => saveServiceMode(option.value)}
           style={{
             textAlign: 'left',
             padding: 18,
             borderRadius: 14,
             border: `2px solid ${currentMode === option.value ? '#9A6A45' : (isDarkMode ? 'rgba(255,255,255,0.12)' : '#E2E8F0')}`,
             background: currentMode === option.value ? (isDarkMode ? 'rgba(154,106,69,0.2)' : '#F8EFE7') : (isDarkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF'),
             color: isDarkMode ? '#F8FAFC' : ink,
             cursor: 'pointer',
           }}
         >
           <i className={`bi ${option.icon}`} style={{ color: '#9A6A45', fontSize: 24 }}></i>
           <div style={{ fontWeight: 700, marginTop: 10 }}>{option.title}</div>
           <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 6, color: isDarkMode ? '#CBD5E1' : '#64748B' }}>{option.description}</div>
           {currentMode === option.value && <div style={{ color: '#477A58', fontSize: 12, marginTop: 10, fontWeight: 700 }}>ACTIVE</div>}
         </button>
       ))}
     </div>
   </div>
 );
};

 const renderBusinessTab = () => {
  const settings = businessSettings || { profitMargin: 35, taxRate: 8, expenseRate: 55, refundRate: 2 };
  
  return (
    <div style={styles.settingSection}>
      <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
        <i className="bi bi-calculator" style={{ color: blue }}></i> 
        {t('business_financial_settings') || 'Business Financial Settings'}
      </h4>
      <p style={{ ...styles.sectionDesc, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
        {t('business_settings_description') || 'Set your own rates for accurate profit and tax calculation'}
      </p>
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
        {/* Profit Margin */}
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-graph-up" style={{ color: green }}></i> 
            {t('profit_margin_label') || 'Profit Margin (%)'}
          </label>
          <input
            type="number"
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}
            value={settings.profitMargin}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              setBusinessSettings(prev => ({ ...prev, profitMargin: val }));
            }}
            min="0"
            max="100"
            step="0.5"
          />
          <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('current') || 'Current'}: {settings.profitMargin}%
          </span>
        </div>
        
        {/* Tax Rate */}
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-receipt" style={{ color: '#F59E0B' }}></i> 
            {t('tax_rate_label') || 'Tax Rate (%)'}
          </label>
          <input
            type="number"
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}
            value={settings.taxRate}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              setBusinessSettings(prev => ({ ...prev, taxRate: val }));
            }}
            min="0"
            max="100"
            step="0.5"
          />
          <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('current') || 'Current'}: {settings.taxRate}%
          </span>
        </div>
        
        {/* Expense Rate */}
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-box-seam" style={{ color: red }}></i> 
            {t('expense_rate_label') || 'Expense Rate (%)'}
          </label>
          <input
            type="number"
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}
            value={settings.expenseRate}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              setBusinessSettings(prev => ({ ...prev, expenseRate: val }));
            }}
            min="0"
            max="100"
            step="0.5"
          />
          <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('current') || 'Current'}: {settings.expenseRate}%
          </span>
        </div>
        
        {/* Refund Rate */}
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-arrow-counterclockwise" style={{ color: purple }}></i> 
            {t('refund_rate_label') || 'Refund Rate (%)'}
          </label>
          <input
            type="number"
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}
            value={settings.refundRate}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              setBusinessSettings(prev => ({ ...prev, refundRate: val }));
            }}
            min="0"
            max="100"
            step="0.5"
          />
          <span style={{ fontSize: "11px", color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            {t('current') || 'Current'}: {settings.refundRate}%
          </span>
        </div>
      </div>
      
      {/* ===== BUTTONS ===== */}
      <div style={{ 
        display: "flex", 
        gap: "10px", 
        marginTop: "16px",
        flexWrap: "wrap"
      }}>
        <button
          onClick={() => {
            try {
              localStorage.setItem(`business-settings-${restaurantId}`, JSON.stringify(businessSettings));
              alert(t('business_settings_saved') || '✅ Business settings saved successfully!');
              computeStats(orders, msgList, tables);
              if (typeof addNotification === 'function') {
                addNotification('system', t('business_settings_saved_notification') || '✅ Business settings saved!');
              }
            } catch (error) {
              console.error('Error saving settings:', error);
              alert(t('business_settings_save_failed') || '❌ Failed to save settings. Please try again.');
            }
          }}
          style={{
            padding: "10px 24px",
            borderRadius: "8px",
            border: "none",
            background: `linear-gradient(135deg, ${blue}, ${blueDark})`,
            color: '#FFF',
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "6px"
          }}
        >
          <i className="bi bi-check2"></i> {t('save_settings') || 'Save Settings'}
        </button>
        
        <button
          onClick={() => {
            if (confirm(t('reset_to_defaults_confirm') || '⚠️ Reset to default values (35%, 8%, 55%, 2%)?')) {
              try {
                const defaults = { profitMargin: 35, taxRate: 8, expenseRate: 55, refundRate: 2 };
                setBusinessSettings(defaults);
                localStorage.setItem(`business-settings-${restaurantId}`, JSON.stringify(defaults));
                alert(t('settings_reset') || '🔄 Settings reset to defaults');
                computeStats(orders, msgList, tables);
                if (typeof addNotification === 'function') {
                  addNotification('system', t('settings_reset_notification') || '🔄 Settings reset to defaults');
                }
              } catch (error) {
                console.error('Error resetting settings:', error);
                alert(t('settings_reset_failed') || '❌ Failed to reset settings.');
              }
            }
          }}
          style={{
            padding: "10px 24px",
            borderRadius: "8px",
            border: "none",
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
            color: isDarkMode ? '#94A3B8' : '#64748B',
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "6px"
          }}
        >
          <i className="bi bi-arrow-counterclockwise"></i> {t('reset_to_defaults') || 'Reset to Defaults'}
        </button>
      </div>
      
      {/* ===== CURRENT SETTINGS DISPLAY ===== */}
      <div style={{ 
        marginTop: "16px", 
        padding: "14px 16px", 
        background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5', 
        borderRadius: "8px",
        border: `1px solid ${isDarkMode ? 'rgba(16,185,129,0.2)' : '#A7F3D0'}`
      }}>
        <p style={{ fontSize: "13px", color: isDarkMode ? '#F8FAFC' : ink, margin: 0 }}>
          <i className="bi bi-info-circle" style={{ color: '#10B981', marginRight: "6px" }}></i>
          <strong>{t('current_settings_label') || 'Current Settings:'}</strong> 
          {t('profit') || 'Profit'} = {settings.profitMargin}% • 
          {t('tax') || 'Tax'} = {settings.taxRate}% • 
          {t('expenses') || 'Expenses'} = {settings.expenseRate}% • 
          {t('refunds') || 'Refunds'} = {settings.refundRate}%
        </p>
      </div>
      
      {/* ===== EXAMPLE CALCULATION ===== */}
      <div style={{ 
        marginTop: "12px", 
        padding: "14px 16px", 
        background: isDarkMode ? 'rgba(59,130,246,0.08)' : '#EFF4FF', 
        borderRadius: "8px",
        border: `1px solid ${isDarkMode ? 'rgba(59,130,246,0.2)' : '#BFDBFE'}`
      }}>
        <p style={{ fontSize: "13px", color: isDarkMode ? '#F8FAFC' : ink, margin: 0 }}>
          <i className="bi bi-calculator" style={{ color: blue, marginRight: "6px" }}></i>
          <strong>{t('example_calculation') || 'Example with ETB 1000 revenue:'}</strong><br />
          {t('profit') || 'Profit'}: ETB {settings.profitMargin * 10} • 
          {t('tax') || 'Tax'}: ETB {settings.taxRate * 10} • 
          {t('expenses') || 'Expenses'}: ETB {settings.expenseRate * 10} • 
          {t('refunds') || 'Refunds'}: ETB {settings.refundRate * 10}
        </p>
      </div>
    </div>
  );
}; 

 
 const renderProfileTab = () => {
  return (
    <div style={styles.settingSection}>
      {profileError && (
        <div role="alert" style={{ marginBottom: "16px", color: red, fontWeight: 600 }}>
          {profileError}
        </div>
      )}
      {profileSaved && (
        <div role="status" style={{ marginBottom: "16px", color: green, fontWeight: 600 }}>
          {profileSaved}
        </div>
      )}
      {profileLoading && (
        <div role="status" style={{ marginBottom: "16px", color: isDarkMode ? "#94A3B8" : "#64748B" }}>
          Loading restaurant profile…
        </div>
      )}
      <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
        <i className="bi bi-person" style={{ color: blue }}></i> 
        {t('profile_information') || 'Profile Information'}
      </h4>

      {/* ===== PROFILE PHOTO ===== */}
      <div style={styles.profilePhotoSection}>
        <div style={styles.profilePhotoWrapper}>
          <img 
            src={localPhoto || profilePhotoPreview || 'https://ui-avatars.com/api/?name=Admin&background=D4AF7A&color=fff&size=120'} 
            alt="Profile" 
            style={styles.profilePhotoLarge}
            onError={(e) => {
              e.target.src = 'https://ui-avatars.com/api/?name=Admin&background=D4AF7A&color=fff&size=120';
            }}
          />
          <button 
            style={styles.photoUploadBtn} 
            onClick={() => document.getElementById('profilePhotoInput').click()}
            title="Upload Photo"
          >
            <i className="bi bi-camera"></i>
          </button>
          <input 
            type="file" 
            id="profilePhotoInput" 
            style={{ display: 'none' }} 
            accept="image/png, image/jpeg, image/gif, image/webp"
            onChange={handlePhotoUpload}
          />
        </div>
        <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button 
            style={{
              padding: '6px 16px',
              borderRadius: '6px',
              border: 'none',
              background: blue,
              color: '#FFF',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
            onClick={() => document.getElementById('profilePhotoInput').click()}
          >
            <i className="bi bi-upload"></i> {t('upload') || 'Upload'}
          </button>
          {(localPhoto || profilePhotoPreview) && (
            <button 
              style={{
                padding: '6px 16px',
                borderRadius: '6px',
                border: 'none',
                background: '#EF4444',
                color: '#FFF',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              onClick={removePhoto}
            >
              <i className="bi bi-trash"></i> {t('remove') || 'Remove'}
            </button>
          )}
        </div>
        <p style={{ 
          fontSize: '11px', 
          color: isDarkMode ? '#94A3B8' : '#64748B',
          marginTop: '6px',
          textAlign: 'center'
        }}>
          <i className="bi bi-info-circle"></i> 
          {t('photo_upload_info') || 'Click camera icon or Upload button (PNG, JPG, max 5MB)'}
        </p>
      </div>

      {/* ===== PROFILE FORM ===== */}
      <div style={styles.profileForm} className="profileFormGrid">
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-shop"></i> {t('restaurant_name') || 'Restaurant Name'}
          </label>
          <input 
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
            value={formData.name || ''}
            onChange={(e) => updateProfileField("name", e.target.value)}
            placeholder={t('enter_restaurant_name') || 'Enter your restaurant name'}
            maxLength={120}
            disabled={!profileLoaded || profileSaving}
          />
        </div>
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-envelope"></i> {t('email_address') || 'Email Address'}
          </label>
          <input 
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
            type="email"
            value={formData.email || ''}
            onChange={(e) => updateProfileField("email", e.target.value)}
            placeholder={t('enter_email_address') || 'Enter your email address'}
            maxLength={254}
            disabled={!profileLoaded || profileSaving}
          />
        </div>
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-telephone"></i> {t('phone_number') || 'Phone Number'}
          </label>
          <input 
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
            type="tel"
            value={formData.phone || ''}
            onChange={(e) => updateProfileField("phone", e.target.value)}
            placeholder={t('enter_phone_number') || 'Enter your phone number'}
            maxLength={40}
            disabled={!profileLoaded || profileSaving}
          />
        </div>
        <div style={styles.formGroup}>
          <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
            <i className="bi bi-shield-check"></i> {t('role') || 'Role'}
          </label>
          <input 
            style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
            value={isAdmin ? (t('administrator') || 'Administrator') : (t('restaurant_owner') || 'Restaurant Owner')}
            readOnly
          />
        </div>
      </div>
      
      {/* ===== SAVE BUTTON ===== */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'flex-end', 
        marginTop: '16px',
        paddingTop: '16px',
        borderTop: isDarkMode ? '1px solid rgba(255,255,255,0.05)' : '1px solid #E2E8F0',
        gap: '8px',
        flexWrap: 'wrap'
      }}>
        <button 
          style={{
            padding: "10px 24px",
            borderRadius: "8px",
            border: "none",
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9',
            color: isDarkMode ? '#94A3B8' : '#64748B',
            fontWeight: 600,
            cursor: "pointer",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            gap: "6px"
          }}
          type="button"
          disabled={!profileLoaded || profileSaving}
          onClick={() => {
            setFormData({
              name: restaurant?.name || "",
              email: restaurant?.email || "",
              phone: restaurant?.phone || ""
            });
            setProfileError("");
            setProfileSaved("");
            addNotification('system', t('form_reset') || 'Form reset');
          }}
        >
          <i className="bi bi-arrow-counterclockwise"></i> {t('reset') || 'Reset'}
        </button>
        <button 
          style={{
            ...styles.saveBtn,
            boxShadow: '0 4px 16px rgba(212,175,122,0.3)'
          }}
          onClick={handleSaveProfile}
          type="button"
          disabled={!profileLoaded || profileSaving}
        >
          <i className="bi bi-check2"></i> {profileSaving ? 'Saving…' : (t('save_profile') || 'Save Profile')}
        </button>
      </div>
    </div>
  );
};
 

 const renderSecurityTab = () => {
  const is2FAOn = localStorage.getItem('is2FAEnabled') === 'true';

  return (
    <div>
      {/* ===== CHANGE PASSWORD ===== */}
      <div style={styles.settingSection}>
        <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
          <i className="bi bi-key" style={{ color: blue }}></i> 
          {t('change_password') || 'Change Password'}
        </h4>
        <p style={{ ...styles.sectionDesc, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          {t('password_requirements') || 'Use at least 6 characters with letters and numbers'}
        </p>
        <div style={styles.securityForm}>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('current_password') || 'Current Password'}
            </label>
            <div style={styles.passwordInputWrapper}>
              <input 
                type={showCurrentPassword ? "text" : "password"} 
                style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
                value={currentPassword} 
                onChange={(e) => setCurrentPassword(e.target.value)} 
                placeholder={t('enter_current_password') || 'Enter current password'} 
              />
              <button style={styles.passwordToggle} onClick={() => setShowCurrentPassword(!showCurrentPassword)}>
                <i className={showCurrentPassword ? "bi bi-eye-slash" : "bi bi-eye"}></i>
              </button>
            </div>
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('new_password') || 'New Password'}
            </label>
            <div style={styles.passwordInputWrapper}>
              <input 
                type={showNewPassword ? "text" : "password"} 
                style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
                value={newPassword} 
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (e.target.value.length > 0) calculatePasswordStrength(e.target.value);
                }} 
                placeholder={t('enter_new_password') || 'Enter new password'} 
              />
              <button style={styles.passwordToggle} onClick={() => setShowNewPassword(!showNewPassword)}>
                <i className={showNewPassword ? "bi bi-eye-slash" : "bi bi-eye"}></i>
              </button>
            </div>
            {newPassword.length > 0 && (
              <div style={styles.strengthContainer}>
                <div style={styles.strengthBar}>
                  <div style={{ ...styles.strengthFill, width: passwordStrength + '%', background: getStrengthColor() }}></div>
                </div>
                <span style={{ ...styles.strengthText, color: getStrengthColor() }}>
                  {passwordStrengthText || (passwordStrength < 30 ? t('weak') || 'Weak' : passwordStrength < 60 ? t('fair') || 'Fair' : passwordStrength < 80 ? t('good') || 'Good' : t('strong') || 'Strong')}
                </span>
              </div>
            )}
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('confirm_password') || 'Confirm Password'}
            </label>
            <div style={styles.passwordInputWrapper}>
              <input 
                type={showConfirmPassword ? "text" : "password"} 
                style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
                value={confirmPassword} 
                onChange={(e) => setConfirmPassword(e.target.value)} 
                placeholder={t('confirm_new_password') || 'Confirm new password'} 
              />
              <button style={styles.passwordToggle} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                <i className={showConfirmPassword ? "bi bi-eye-slash" : "bi bi-eye"}></i>
              </button>
            </div>
          </div>
          {passwordError && <div style={styles.errorMessage}><i className="bi bi-exclamation-circle"></i> {passwordError}</div>}
          {passwordSuccess && <div style={styles.successMessage}><i className="bi bi-check-circle"></i> {passwordSuccess}</div>}
          <button style={styles.saveBtn} onClick={handlePasswordChange}>
            <i className="bi bi-check2"></i> {t('update_password') || 'Update Password'}
          </button>
        </div>
      </div>

      {/* ===== TWO-FACTOR AUTHENTICATION (6-DIGIT CODE) ===== */}
      <div style={styles.settingSection}>
        <div style={styles.toggleSection}>
          <div>
            <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
              <i className="bi bi-shield-check" style={{ color: '#8B5CF6' }}></i> 
              {t('two_factor_authentication') || 'Two-Factor Authentication'}
              <span style={{ 
                fontSize: '11px', 
                fontWeight: 400, 
                color: '#8B5CF6', 
                marginLeft: '8px',
                background: isDarkMode ? 'rgba(139,92,246,0.15)' : '#EDE9FE',
                padding: '2px 10px',
                borderRadius: '12px'
              }}>
                {t('six_digit_code') || '6-digit code'}
              </span>
            </h4>
            <p style={{ ...styles.sectionDesc, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {is2FAOn 
                ? t('2fa_enabled_message') || '✅ 2FA enabled. You will need a 6-digit code on login.'
                : t('2fa_disabled_message') || 'Add extra security with a 6-digit verification code on login'}
            </p>
          </div>
          <button 
            style={{ 
              ...styles.toggleBtn, 
              background: is2FAOn ? '#10B981' : '#6B7280',
              boxShadow: is2FAOn ? '0 0 20px rgba(16,185,129,0.3)' : 'none'
            }}
            onClick={() => {
              if (is2FAOn) {
                if (confirm(t('disable_2fa_confirm') || '⚠️ Disable Two-Factor Authentication?')) {
                  localStorage.removeItem('is2FAEnabled');
                  localStorage.removeItem('2FAVerified');
                  addNotification('system', t('2fa_disabled') || '🔓 2FA disabled');
                  alert(t('2fa_disabled_success') || '✅ Two-Factor Authentication disabled.');
                }
              } else {
                const code = Math.floor(100000 + Math.random() * 900000).toString();
                localStorage.setItem('pending2FACode', code);
                alert(`${t('your_6_digit_code') || '🔐 Your 6-digit verification code is:'}\n\n${code}\n\n${t('enter_code_to_enable') || 'Enter this code to enable 2FA.'}`);
                setShow2FASetup(true);
                setGeneratedCode(code);
                setTwoFAStep('verify');
              }
            }}
          >
            {is2FAOn ? (t('enabled') || '✅ Enabled') : (t('enable_2fa') || 'Enable 2FA')}
          </button>
        </div>

        {is2FAOn && (
          <div style={{
            marginTop: '12px',
            padding: '12px 16px',
            borderRadius: '8px',
            background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
            border: '1px solid #10B981',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <i className="bi bi-shield-lock" style={{ color: '#10B981' }}></i>
            <span style={{ fontSize: '13px', color: isDarkMode ? '#F8FAFC' : ink }}>
              {t('2fa_active_message') || '🔐 2FA is active. Enter a <strong>6-digit</strong> code on every login.'}
            </span>
          </div>
        )}

        {show2FASetup && twoFAStep === 'verify' && (
          <div style={{
            marginTop: '12px',
            padding: '16px',
            borderRadius: '8px',
            background: isDarkMode ? 'rgba(139,92,246,0.08)' : '#EDE9FE',
            border: isDarkMode ? '1px solid rgba(139,92,246,0.15)' : '1px solid #C4B5FD'
          }}>
            <p style={{ fontSize: '13px', color: isDarkMode ? '#F8FAFC' : ink, marginBottom: '8px' }}>
              <i className="bi bi-envelope" style={{ color: '#8B5CF6' }}></i>
              {t('enter_verification_code') || 'Enter the <strong>6-digit</strong> verification code:'}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder={t('six_digit_code_placeholder') || '6-digit code'}
                maxLength="6"
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                  background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                  color: isDarkMode ? '#F8FAFC' : ink,
                  fontSize: '20px',
                  outline: 'none',
                  textAlign: 'center',
                  letterSpacing: '8px',
                  fontWeight: 600
                }}
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
              <button
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: `linear-gradient(135deg, #8B5CF6, #6D28D9)`,
                  color: '#FFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                onClick={() => {
                  if (verificationCode === generatedCode) {
                    localStorage.setItem('is2FAEnabled', 'true');
                    localStorage.setItem('2FAVerified', 'true');
                    setShow2FASetup(false);
                    setVerificationCode('');
                    setTwoFAStep('setup');
                    addNotification('system', t('2fa_enabled_success') || '✅ 2FA enabled successfully!');
                    alert(t('2fa_enabled_success_alert') || '✅ Two-Factor Authentication enabled!');
                  } else {
                    alert(t('invalid_code') || '❌ Invalid 6-digit code. Please try again.');
                    setVerificationCode('');
                  }
                }}
                disabled={verificationCode.length !== 6}
              >
                <i className="bi bi-check2"></i> {t('verify') || 'Verify'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#8B5CF6',
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                onClick={() => {
                  const code = Math.floor(100000 + Math.random() * 900000).toString();
                  setGeneratedCode(code);
                  alert(`${t('new_code') || '🔐 New 6-digit code:'}\n\n${code}`);
                }}
              >
                <i className="bi bi-arrow-repeat"></i> {t('resend_code') || 'Resend Code'}
              </button>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#EF4444',
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                onClick={() => {
                  setShow2FASetup(false);
                  setVerificationCode('');
                  setTwoFAStep('setup');
                }}
              >
                <i className="bi bi-x"></i> {t('cancel') || 'Cancel'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ===== PIN SECURITY (4-DIGIT CODE) ===== */}
      <div style={styles.settingSection}>
        <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : ink }}>
          <i className="bi bi-phone" style={{ color: '#EC4899' }}></i> 
          {t('pin_security') || 'PIN Security'}
          <span style={{ 
            fontSize: '11px', 
            fontWeight: 400, 
            color: '#EC4899', 
            marginLeft: '8px',
            background: isDarkMode ? 'rgba(236,72,153,0.15)' : '#FCE7F3',
            padding: '2px 10px',
            borderRadius: '12px'
          }}>
            {t('four_digit_pin') || '4-digit PIN'}
          </span>
        </h4>
        <p style={{ ...styles.sectionDesc, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
          {t('pin_description') || 'Set a <strong>4-digit</strong> PIN for quick staff check-in and admin verification'}
        </p>
        <div style={styles.securityForm}>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('current_pin') || 'Current PIN'} {getStoredPIN() && <span style={{ color: '#10B981', fontSize: '11px' }}>({t('set') || 'Set'} ✓)</span>}
            </label>
            <input 
              type="password" 
              style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
              value={currentPIN} 
              onChange={(e) => setCurrentPIN(e.target.value.replace(/\D/g, '').slice(0, 4))} 
              placeholder={getStoredPIN() ? (t('enter_current_pin') || 'Enter current PIN') : (t('no_pin_set') || 'No PIN set (leave empty)')}
              maxLength={4}
            />
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('new_pin') || 'New PIN'} <span style={{ color: '#EC4899', fontSize: '11px' }}>({t('four_digits_only') || '4 digits only'})</span>
            </label>
            <input 
              type="password" 
              style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
              value={newPIN} 
              onChange={(e) => setNewPIN(e.target.value.replace(/\D/g, '').slice(0, 4))} 
              placeholder={t('enter_new_pin') || 'Enter new PIN (4 digits only)'} 
              maxLength={4}
            />
            {newPIN.length > 0 && (
              <div style={styles.pinStrengthContainer}>
                <div style={styles.pinStrengthBar}>
                  <div style={{ ...styles.pinStrengthFill, width: newPIN.length === 4 && /^\d+$/.test(newPIN) ? '100%' : (newPIN.length > 0 ? '50%' : '0%'), background: getPinStrengthColor() }}></div>
                </div>
                <span style={{ ...styles.pinStrengthText, color: getPinStrengthColor() }}>
                  {newPIN.length === 4 && /^\d+$/.test(newPIN) ? (t('strong_pin') || '✅ Strong PIN') : newPIN.length > 0 ? (t('enter_exact_4_digits') || '⚠️ Enter exactly 4 digits') : ''}
                </span>
              </div>
            )}
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
              {t('confirm_pin') || 'Confirm PIN'}
            </label>
            <input 
              type="password" 
              style={{ ...styles.formInput, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }} 
              value={confirmPIN} 
              onChange={(e) => setConfirmPIN(e.target.value.replace(/\D/g, '').slice(0, 4))} 
              placeholder={t('confirm_new_pin') || 'Confirm new PIN (4 digits)'} 
              maxLength={4}
            />
          </div>
          {pinError && <div style={styles.errorMessage}><i className="bi bi-exclamation-circle"></i> {pinError}</div>}
          {pinSuccess && <div style={styles.successMessage}><i className="bi bi-check-circle"></i> {pinSuccess}</div>}
          <button style={styles.saveBtn} onClick={handlePINChange}>
            <i className="bi bi-check2"></i> {getStoredPIN() ? (t('update_pin') || 'Update PIN') : (t('set_pin') || 'Set PIN')}
          </button>
          
          {getStoredPIN() && (
            <div style={{
              marginTop: '8px',
              padding: '8px 12px',
              borderRadius: '6px',
              background: isDarkMode ? 'rgba(16,185,129,0.08)' : '#D1FAE5',
              fontSize: '12px',
              color: isDarkMode ? '#94A3B8' : '#64748B',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <i className="bi bi-check-circle" style={{ color: '#10B981' }}></i>
              {t('pin_is_set') || 'PIN is set. Use for staff check-in and admin verification.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
// ===== GET STORED PIN =====
const getStoredPIN = () => {
  return localStorage.getItem('adminPinHash') || '';
};


// ===== NOTIFICATIONS TAB =====


// ===== RESTAURANT TAB =====


// ===== STAFF TAB =====

 
 
 
  <div style={styles.settingSection}>
    <h4 style={{ ...styles.sectionTitle, color: isDarkMode ? '#F8FAFC' : '#10B981' }}>
      <i className="bi bi-database" style={{ color: '#10B981' }}></i> Data & Backup
    </h4>
    <div style={styles.backupOptions}>
      <div style={{ ...styles.backupOption, borderColor: isDarkMode ? 'rgba(255,255,255,0.05)' : '#E2E8F0' }}>
        <div>
          <div style={{ color: isDarkMode ? '#F8FAFC' : ink, fontWeight: 500 }}>Auto Backup</div>
          <div style={{ color: isDarkMode ? '#94A3B8' : '#64748B', fontSize: '12px' }}>Automatically backup your data</div>
        </div>
        <label style={styles.switch}>
          <input type="checkbox" checked={backupSettings.autoBackup} onChange={() => handleSettingsToggle('backup', 'autoBackup')} />
          <span style={styles.switchSlider}></span>
        </label>
      </div>
      {backupSettings.autoBackup && (
        <div style={styles.backupFrequencySection}>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>Backup Frequency</label>
            <select style={{ ...styles.formSelect, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div style={styles.formGroup}>
            <label style={{ ...styles.formLabel, color: isDarkMode ? '#94A3B8' : '#64748B' }}>Backup Location</label>
            <select style={{ ...styles.formSelect, background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC', color: isDarkMode ? '#F8FAFC' : ink }}>
              <option value="local">Local Storage</option>
              <option value="cloud">Cloud Backup</option>
            </select>
          </div>
        </div>
      )}
    </div>
    <div style={styles.backupActions}>
      <button style={styles.exportBtn}><i className="bi bi-download"></i> Export Data</button>
      <button style={styles.backupNowBtn}><i className="bi bi-arrow-repeat"></i> Backup Now</button>
    </div>
  </div>
 
  function renderCampaignModal() {
    if (!showCampaignModal) return null;
    return (
      <div style={styles.modalOverlay} onClick={() => setShowCampaignModal(false)}>
        <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div style={styles.modalHeader}>
            <h3 style={styles.modalTitle}><i className="bi bi-megaphone"></i> {t('create_campaign')}</h3>
            <button style={styles.modalClose} onClick={() => setShowCampaignModal(false)}>✕</button>
          </div>
          <input style={styles.modalInput} placeholder={t('campaign_name') + " *"} value={newCampaign.name} onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })} />
          <input style={styles.modalInput} placeholder={t('description')} value={newCampaign.description} onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })} />
          <input style={styles.modalInput} placeholder={t('discount_example')} value={newCampaign.discount} onChange={(e) => setNewCampaign({ ...newCampaign, discount: e.target.value })} />
          <div style={{ display: "flex", gap: "8px" }}>
            <input style={{ ...styles.modalInput, flex: 1 }} type="date" placeholder={t('start_date')} value={newCampaign.startDate} onChange={(e) => setNewCampaign({ ...newCampaign, startDate: e.target.value })} />
            <input style={{ ...styles.modalInput, flex: 1 }} type="date" placeholder={t('end_date')} value={newCampaign.endDate} onChange={(e) => setNewCampaign({ ...newCampaign, endDate: e.target.value })} />
          </div>
          <div style={styles.modalActions}>
            <button style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }} onClick={() => setShowCampaignModal(false)}>{t('cancel')}</button>
            <button style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} onClick={createCampaign}>{t('create')}</button>
          </div>
        </div>
      </div>
    );
  }
  <button
  onClick={() => {
    const stored = JSON.parse(localStorage.getItem(`tables-${restaurantId}`) || "[]");
    console.log('🔍 DEBUG - Tables in localStorage:', stored);
    console.log('🔍 DEBUG - Tables in state:', tables);
    console.log('🔍 DEBUG - State length:', tables.length);
    
    if (stored.length > 0 && tables.length === 0) {
      console.log('❌ Tables exist but NOT in state! Force loading...');
      setTables(stored);
      setTimeout(() => {
        console.log('📋 Tables after force set:', tables);
        alert(`✅ Force loaded ${stored.length} tables!`);
      }, 100);
    } else {
      alert(`📋 localStorage: ${stored.length} tables | State: ${tables.length} tables`);
    }
  }}
  style={{
    padding: '8px 16px',
    borderRadius: '6px',
    border: 'none',
    background: '#8B5CF6',
    color: '#FFF',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  }}
>
  <i className="bi bi-bug"></i> Debug Tables
</button>
   function renderRecommendationModal() {
  if (!showRecommendationModal) return null;
  
  const rating = recommendationRating;
  const setRating = setRecommendationRating;
  const feedbackText = recommendationText;
  const setFeedbackText = setRecommendationText;
  const isSubmitting = recommendationSubmitting;
  const setIsSubmitting = setRecommendationSubmitting;
  
  return (
    <div style={styles.modalOverlay} onClick={() => setShowRecommendationModal(false)}>
      <div style={{ ...styles.modal, maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}>
            <i className="bi bi-star" style={{ color: '#F59E0B', marginRight: "8px" }}></i>
            Send Recommendation
          </h3>
          <button style={styles.modalClose} onClick={() => setShowRecommendationModal(false)}>✕</button>
        </div>
        
        <p style={{ fontSize: "13px", color: isDarkMode ? '#94A3B8' : '#64748B', marginBottom: "16px" }}>
          Share your feedback with the owner:
        </p>
        
        {/* Star Rating */}
        <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginBottom: "12px" }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              style={{
                background: "none",
                border: "none",
                fontSize: "32px",
                cursor: "pointer",
                color: star <= rating ? '#F59E0B' : (isDarkMode ? '#334155' : '#E2E8F0'),
                transition: "all 0.2s ease"
              }}
              onClick={() => setRating(star)}
            >
              ★
            </button>
          ))}
        </div>
        
        {/* Feedback Text - NO NAME FIELD */}
        <textarea
          style={{ 
            width: "100%", 
            padding: "12px 14px", 
            borderRadius: "8px", 
            border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            background: isDarkMode ? 'rgba(255,255,255,0.05)' : "#F8FAFC",
            color: isDarkMode ? '#F8FAFC' : ink,
            fontSize: "14px",
            outline: "none",
            minHeight: "80px",
            resize: "vertical",
            fontFamily: "'Inter', sans-serif"
          }}
          placeholder="Share your experience (optional)"
          value={feedbackText}
          onChange={(e) => setFeedbackText(e.target.value)}
        />
        
        {/* Note: No name needed */}
        <p style={{ 
          fontSize: "11px", 
          color: isDarkMode ? '#64748B' : '#94A3B8',
          marginTop: "6px",
          marginBottom: "16px"
        }}>
          <i className="bi bi-info-circle"></i> No name needed - anonymous feedback
        </p>
        
        {/* Buttons */}
        <div style={styles.modalActions}>
          <button 
            style={{ ...styles.modalBtn, ...styles.modalBtnSecondary }}
            onClick={() => setShowRecommendationModal(false)}
          >
            Cancel
          </button>
          <button 
            style={{ 
              ...styles.modalBtn, 
              ...styles.modalBtnPrimary,
              opacity: isSubmitting ? 0.6 : 1,
              cursor: isSubmitting ? 'default' : 'pointer'
            }}
            onClick={() => {
              if (isSubmitting) return;
              setIsSubmitting(true);
              
              handleRecommendationSubmit(rating, feedbackText, null);
              
              setTimeout(() => {
                setIsSubmitting(false);
                setRating(5);
                setFeedbackText('');
              }, 500);
            }}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <><i className="bi bi-arrow-repeat" style={{ animation: "spin 1s linear infinite" }}></i> Sending</>
            ) : (
              <><i className="bi bi-send"></i> Send</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
 
  function renderCommandPalette() {
    if (!showCommandPalette) return null;
    const filtered = navItems.filter(item => item.label.toLowerCase().includes(searchQuery.toLowerCase()));
    return (
      <div style={styles.commandPaletteOverlay} onClick={() => setShowCommandPalette(false)}>
        <div style={styles.commandPalette} onClick={(e) => e.stopPropagation()}>
          <div style={{ position: "relative" }}>
            <i className="bi bi-search" style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }}></i>
            <input style={styles.commandInput} placeholder={t('search_commands')} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} autoFocus />
          </div>
          <div style={styles.commandList}>
            {filtered.map((item) => (
              <div key={item.key} style={styles.commandItem} onClick={() => { handleNavigation(item.key); setShowCommandPalette(false); }} onMouseEnter={(e) => e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.05)' : "#F1F5F9"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                <i className={item.icon} style={{ fontSize: "14px", width: "18px" }}></i>
                <span>{item.label}</span>
                <span style={styles.commandShortcut}>⌘K</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

 
  if (!restaurantId) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', background: '#F8FAFC', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <i className="bi bi-exclamation-circle" style={{ fontSize: '48px', color: red }}></i>
        <h1 style={{ fontSize: '48px', color: red }}>Error</h1>
        <h2>No Restaurant ID found in URL</h2>
        <button onClick={() => navigate('/')} style={{ marginTop: '20px', padding: '10px 24px', background: blue, color: 'white', border: 'none', borderRadius: '8px', fontSize: '16px', cursor: 'pointer' }}>Go Home</button>
      </div>
    );
  }

  return (
    <div style={styles.appContainer}>
      {/* Sidebar */}
      
        <div style={styles.sidebar}>
  {isMobile && isSidebarOpen && (
    <button
      onClick={() => setIsSidebarOpen(false)}
      style={{
        position: "absolute",
        top: "12px",
        right: "12px",
        width: "36px",
        height: "36px",
        borderRadius: "50%",
        border: "none",
        background: isDarkMode ? "rgba(255,255,255,0.1)" : "#F1F5F9",
        color: isDarkMode ? "#F8FAFC" : "#0B0B0D",
        fontSize: "18px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10
      }}
      title="Close menu"
    >
      <i className="bi bi-x-lg"></i>
    </button>
  )}

        <div style={styles.logo}>
          <div style={styles.logoMark}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 002-2V2" />
              <path d="M7 2v20" />
              <path d="M21 15V2" />
              <path d="M17 15v7" />
              <path d="M21 22H3" />
            </svg>
          </div>
          <span style={styles.logoText}>Menu Nova</span>
        </div>

        <nav style={styles.nav}>
          {navItems.map((item) => (
            <div
              key={item.key}
              style={{ ...styles.navItem, ...(activeView === item.key ? styles.navItemActive : {}) }}
              onClick={() => handleNavigation(item.key)}
            >
              {activeView === item.key && <span style={styles.navActiveBar}></span>}
              <span style={styles.navIcon}><i className={item.icon}></i></span>
              {item.label}
            </div>
          ))}
        </nav>

        <div style={styles.sidebarFooter}>
          <button style={styles.logoutBtnSidebar} onClick={handleLogout}>
            <i className="bi bi-box-arrow-right" style={{ marginRight: "6px" }}></i> Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={styles.mainContent}>
        {/* Header - Toggle Sidebar Button on the Right */}
      {/* ===== HEADER ===== */}
 {/* ===== HEADER ===== */}
<div style={styles.header}>
  <div style={{ 
    display: "flex", 
    alignItems: "center", 
    gap: "12px",
    flexWrap: "wrap"
  }}>
    <button style={styles.toolbarBtn} onClick={toggleSidebar} title="Toggle Sidebar">
      <i className={isSidebarOpen ? "bi bi-x-lg" : "bi bi-list"}></i>
    </button>
    <div>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
        <h1 style={styles.headerTitle}>
          {restaurant?.name || t('restaurant_dashboard')}
        </h1>
      </div>
      <div style={{ 
        display: "flex", 
        alignItems: "center", 
        gap: "12px",
        marginTop: "4px",
        flexWrap: "wrap"
      }}>
        <span style={{
          fontSize: "13px",
          color: isDarkMode ? '#94A3B8' : '#64748B'
        }}>
          <i className="bi bi-currency-dollar" style={{ color: '#10B981' }}></i>
          {t('today_revenue')}: ETB {stats.todayRevenue?.toFixed(2) || '0.00'}
        </span>
        <span style={{
          fontSize: "12px",
          color: isDarkMode ? '#64748B' : '#94A3B8'
        }}>
          <i className="bi bi-clock"></i>
          {new Date().toLocaleDateString()}
        </span>
      </div>
    </div>
  </div>

  {/* ===== TOOLBAR BUTTONS ===== */}
  <div style={styles.toolbarRight}>
    <button style={styles.toolbarBtn} onClick={toggleLanguage} title="Toggle Language">
      <i className="bi bi-globe"></i>
      <span style={{ fontSize: '11px', fontWeight: 700, marginLeft: '4px' }}>
        {language === 'en' ? 'EN' : 'አማ'}
      </span>
    </button>
    <button style={styles.toolbarBtn} onClick={toggleDarkMode}>
      <i className={isDarkMode ? "bi bi-sun-fill" : "bi bi-moon-fill"}></i>
    </button>
    <button style={styles.toolbarBtn} onClick={() => setShowCommandPalette(true)}>
      <i className="bi bi-command"></i>
    </button>
 
    
    {/* NOTIFICATION BELL */}
    <div style={styles.notificationWrapper}>
      <button style={styles.toolbarBtn} onClick={() => setShowNotifications(!showNotifications)}>
        <i className="bi bi-bell-fill"></i>
        {notifications.filter(n => !n.read).length > 0 && (
          <span style={styles.notificationBadge}>
            {notifications.filter(n => !n.read).length}
          </span>
        )}
      </button>
      {showNotifications && (
        <div style={styles.notificationDropdown}>
          {notifications.length === 0 ? (
            <p style={styles.notificationEmpty}>No notifications</p>
          ) : (
            <>
              {notifications.map(notif => (
                <div key={notif.id} style={{ 
                  ...styles.notificationItem, 
                  ...(!notif.read ? styles.notificationUnread : {}) 
                }} onClick={() => {}}>
                  <div style={{ 
                    ...styles.notificationIcon, 
                    background: notif.type === 'order' ? `${blue}15` : 
                               notif.type === 'feedback' ? `${orange}15` : `${purple}15`, 
                    color: notif.type === 'order' ? blue : 
                           notif.type === 'feedback' ? orange : purple 
                  }}>
                    <i className={`bi bi-${notif.icon}`}></i>
                  </div>
                  <div style={styles.notificationContent}>
                    <p style={styles.notificationMessage}>{notif.message}</p>
                    <span style={styles.notificationTime}>{notif.time}</span>
                  </div>
                </div>
              ))}
              <div style={styles.notificationClear} onClick={clearAllNotifications}>Clear all</div>
            </>
          )}
        </div>
      )}
    </div>

    {/* ===== PROFILE BUTTON - UPDATES EVERYWHERE ===== */}
      
<button 
  style={{
    ...styles.profileBtn,
    padding: "3px",
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    border: `2px solid ${profilePhotoPreview || localPhoto ? gold : '#D4AF7A'}`,
    overflow: "hidden",
    background: 'transparent',
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: `0 0 20px ${profilePhotoPreview || localPhoto ? `rgba(212,175,122,0.3)` : 'rgba(212,175,122,0.1)'}`,
    transition: "all 0.3s ease"
  }}
  onClick={() => setActiveView('Settings')}
  title="Profile Settings"
>
  {profilePhotoPreview || localPhoto ? (
    <img 
      src={profilePhotoPreview || localPhoto} 
      alt="Profile" 
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        borderRadius: "50%"
      }}
    />
  ) : (
    <span style={{
      ...styles.profileAvatar,
      fontSize: "18px",
      color: isDarkMode ? '#F8FAFC' : '#0B0B0D'
    }}>
      <i className="bi bi-person-fill"></i>
    </span>
  )}
</button>
  </div>
</div>

        {/* View Container */}
        <div style={{ animation: "fadeIn 0.4s ease" }}>
          {activeView === "Dashboard" && renderDashboard()}
          {activeView === "Orders" && renderOrders()}
          {activeView === "Payment Verification" && !isAdmin && <PaymentVerification embedded />}
  
   {activeView === "Menu Management" && renderMenuManagement()}
     
          {activeView === "Kitchen" && renderKitchen()}
          {activeView === "Tables" && renderTables()}
          {activeView === "Staff & Payroll" && renderStaffPayroll()}
          {activeView === "Customers" && renderCustomers()}
          {activeView === "Marketing" && renderMarketing()}
          {activeView === "Analytics" && renderAnalytics()}
          {activeView === "Inventory" && renderInventory()}
          {activeView === "Finance" && renderFinance()}
          {activeView === "Customer Feedback" && renderCustomerFeedback()}
          {activeView === "QR Management" && renderQRManagement()}
          {activeView === "Attendance" && renderAttendance()}
          {activeView === "Shift Settings" && renderShiftSettings()}
          {activeView === "Payroll" && renderPayroll()}
          {activeView === "Messages" && renderCustomerFeedback()}
          {activeView === "WaiterReports" && renderWaiterCalls()}
         
 
          {activeView === "Settings" && renderSettings()}
        </div>
      </div>


      {/* Modals */}
      {renderAddStaffModal()}
      {renderAddFoodModal()}
      {renderAddInventoryModal()}
      {renderCampaignModal()}
      {renderRatingModal()}
      {renderRecommendationModal()}
      {renderCommandPalette()}

      <style>{`
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  * { box-sizing: border-box; }
  i { line-height: 1; }
  .bi { display: inline-block; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: ${isDarkMode ? '#1E293B' : '#F1F5F9'}; }
  ::-webkit-scrollbar-thumb { background: ${isDarkMode ? '#334155' : '#CBD5E1'}; border-radius: 2px; }

  @media (max-width: 768px) {
    .dashboardStatsGrid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .ownerSummaryGrid, .ownerAnalyticsMetricsGrid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .ownerAnalyticsChartsGrid { grid-template-columns: minmax(0, 1fr) !important; }
    .profileFormGrid {
      grid-template-columns: 1fr !important;
    }
    .settingsTitle { font-size: 20px !important; }
    .settingSection { padding: 16px !important; }
    input, select, textarea { font-size: 16px !important; }
    h1 { font-size: 18px !important; }
    h2 { font-size: 16px !important; }
    h3 { font-size: 14px !important; }
  }
  @media (max-width: 480px) {
    .dashboardStatsGrid { grid-template-columns: minmax(0, 1fr) !important; }
    .ownerSummaryGrid, .ownerAnalyticsMetricsGrid { grid-template-columns: minmax(0, 1fr) !important; }
  }
`}</style>
    </div>
  );
}