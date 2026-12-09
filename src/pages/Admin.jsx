import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Building2,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { BACKEND, authHeaders, clearAuth } from "../lib/config";

const navItems = [
  { label: "Overview", icon: LayoutDashboard, target: "overview" },
  { label: "Restaurants", icon: Building2, target: "restaurants" },
  { label: "Menu generator", icon: BarChart3, route: "/menu-generator" },
];

export default function Admin() {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState([]);
  const [email] = useState(() =>
    localStorage.getItem("adminEmail") || sessionStorage.getItem("adminEmail") || "Admin"
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeSection, setActiveSection] = useState("overview");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");

  const loadRestaurants = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${BACKEND}/api/restaurants`, { headers: authHeaders() });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        clearAuth();
        navigate("/admin-login", { replace: true });
        return;
      }
      if (!res.ok) throw new Error(data.message || "Could not load restaurants.");
      setRestaurants(Array.isArray(data) ? data : data.restaurants || []);
      setError("");
    } catch (err) {
      setError(err.message || "Cannot reach the API.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const token = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    const isAdmin = localStorage.getItem("isAdmin") || sessionStorage.getItem("isAdmin");
    if (!token || !isAdmin) {
      navigate("/admin-login", { replace: true });
      return;
    }
    loadRestaurants();
  }, [loadRestaurants, navigate]);

  const filteredRestaurants = useMemo(() => {
    const term = search.trim().toLowerCase();
    return restaurants.filter((restaurant) => {
      const matchesTerm = !term || [restaurant.name, restaurant.owner, restaurant.email, restaurant.phone]
        .some((value) => String(value || "").toLowerCase().includes(term));
      const matchesStatus = statusFilter === "all" || String(restaurant.status || "active").toLowerCase() === statusFilter;
      return matchesTerm && matchesStatus;
    });
  }, [restaurants, search, statusFilter]);

  const logout = () => {
    clearAuth();
    ["isAdmin", "ownerLoggedIn", "adminEmail", "currentUser"].forEach((key) => localStorage.removeItem(key));
    ["isAdmin", "adminEmail", "ownerLoggedIn"].forEach((key) => sessionStorage.removeItem(key));
    navigate("/admin-login", { replace: true });
  };

  const deleteRestaurant = async (restaurant) => {
    if (!window.confirm(`Delete ${restaurant.name}? This cannot be undone.`)) return;
    setDeletingId(String(restaurant.id));
    try {
      const res = await fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurant.id)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not delete restaurant.");
      setRestaurants((current) => current.filter((item) => String(item.id) !== String(restaurant.id)));
    } catch (err) {
      setError(err.message || "Could not delete restaurant.");
    } finally {
      setDeletingId("");
    }
  };

  const activeCount = restaurants.filter((restaurant) => String(restaurant.status || "active").toLowerCase() === "active").length;

  return (
    <div className="admin-shell" style={S.shell}>
      <style>{`
        .admin-shell th { text-align: left; color: #9a8b81; font-size: 10px; letter-spacing: .1em; font-weight: 800; padding: 15px 20px; border-bottom: 1px solid #eee8e3; }
        .admin-shell td { padding: 16px 20px; border-bottom: 1px solid #f1ece8; vertical-align: middle; }
        .admin-shell td small { display: block; color: #88776c; font-size: 11px; margin-top: 4px; }
        .admin-shell input { width: 100%; border: 0; outline: 0; background: transparent; padding: 11px 0; color: #241c18; font-size: 13px; }
        @media (max-width: 900px) {
          .admin-shell { display: block !important; }
          .admin-shell > aside { width: auto !important; min-height: auto !important; padding: 16px !important; }
          .admin-shell > aside nav { display: flex !important; overflow-x: auto; }
          .admin-shell > aside .admin-sidebar-bottom { display: none !important; }
          .admin-shell > main { padding: 24px 16px !important; }
          .admin-shell .admin-stats { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
        }
        @media (max-width: 560px) {
          .admin-shell .admin-topbar, .admin-shell .admin-section-header, .admin-shell .admin-toolbar { align-items: flex-start !important; flex-direction: column !important; }
          .admin-shell .admin-stats { grid-template-columns: 1fr !important; }
          .admin-shell .admin-search { max-width: none !important; width: 100%; }
        }
      `}</style>
      <aside style={S.sidebar}>
        <NavLink to="/admin" style={S.brand}><span style={S.brandMark}>N</span><span>MenuNova</span></NavLink>
        <p style={S.sidebarLabel}>WORKSPACE</p>
        <nav style={S.nav}>
          {navItems.map(({ label, icon: Icon, target, route }) => (
            <button key={target || route} type="button" onClick={() => route ? navigate(route) : setActiveSection(target)} style={{ ...S.navItem, ...(activeSection === target ? S.navItemActive : {}) }}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom" style={S.sidebarBottom}>
          <div style={S.securityNote}><ShieldCheck size={17} /><span>Protected admin workspace</span></div>
          <button type="button" style={S.logout} onClick={logout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>

      <main style={S.main}>
        <header className="admin-topbar" style={S.topbar}>
          <div>
            <p style={S.eyebrow}>ADMINISTRATION / {activeSection.toUpperCase()}</p>
            <h1 style={S.pageTitle}>Good to see you, Admin</h1>
          </div>
          <div style={S.topActions}>
            <span style={S.email}>{email}</span>
            <button style={S.avatar} type="button" onClick={logout} aria-label="Sign out">{email.slice(0, 1).toUpperCase()}</button>
          </div>
        </header>

        {error && <div role="alert" style={S.error}><span>{error}</span><button onClick={() => setError("")} style={S.close}><X size={16} /></button></div>}

        {activeSection === "overview" || activeSection === "restaurants" ? (
          <>
            <section className="admin-stats" style={S.stats}>
              <StatCard label="Total restaurants" value={restaurants.length} icon={Building2} />
              <StatCard label="Active accounts" value={activeCount} icon={ShieldCheck} />
              <StatCard label="New this month" value={restaurants.filter((restaurant) => new Date(restaurant.created_at || 0).getMonth() === new Date().getMonth()).length} icon={BarChart3} />
            </section>
            <section style={S.contentCard}>
              <div className="admin-section-header" style={S.sectionHeader}>
                <div><p style={S.eyebrow}>DIRECTORY</p><h2 style={S.sectionTitle}>Registered restaurants</h2></div>
                <button style={S.primary} type="button" onClick={() => navigate("/register")}><Plus size={17} /> Register restaurant</button>
              </div>
              <div className="admin-toolbar" style={S.toolbar}>
                <div className="admin-search" style={S.search}><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search restaurants, owners, email..." /></div>
                <select style={S.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
                </select>
              </div>
              <div style={S.tableWrap}>
                <table style={S.table}>
                  <thead><tr><th>RESTAURANT</th><th>OWNER / CONTACT</th><th>REGISTERED</th><th>STATUS</th><th> </th></tr></thead>
                  <tbody>
                    {loading ? <tr><td colSpan="5" style={S.empty}>Loading restaurants...</td></tr> : filteredRestaurants.length === 0 ? <tr><td colSpan="5" style={S.empty}>No restaurants match your search.</td></tr> : filteredRestaurants.map((restaurant) => (
                      <tr key={restaurant.id}>
                        <td><div style={S.restaurantCell}><span style={S.restaurantIcon}><Building2 size={17} /></span><div><strong>{restaurant.name}</strong><small>{restaurant.address || "No address provided"}</small></div></div></td>
                        <td><strong style={S.owner}>{restaurant.owner || "Owner"}</strong><small style={S.tableSmall}>{restaurant.email || "No email"}{restaurant.phone ? ` · ${restaurant.phone}` : ""}</small></td>
                        <td style={S.tableSmall}>{restaurant.created_at ? new Date(restaurant.created_at).toLocaleDateString() : "—"}</td>
                        <td><span style={S.status}><i />{restaurant.status || "active"}</span></td>
                        <td><div style={S.rowActions}><button type="button" style={S.linkButton} onClick={() => navigate(`/owner-login/${restaurant.id}`)}>View <ChevronRight size={14} /></button><button type="button" style={S.deleteButton} disabled={deletingId === String(restaurant.id)} onClick={() => deleteRestaurant(restaurant)} aria-label={`Delete ${restaurant.name}`}><Trash2 size={16} /></button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return <article style={S.statCard}><span style={S.statIcon}><Icon size={19} /></span><div><p style={S.statLabel}>{label}</p><strong style={S.statValue}>{value}</strong></div></article>;
}

const S = {
  shell: { minHeight: "100vh", display: "flex", background: "#f7f5f2", color: "#241c18", fontFamily: "Inter, sans-serif" },
  sidebar: { width: 248, background: "#241c18", color: "#fffaf5", padding: "28px 18px", display: "flex", flexDirection: "column", flexShrink: 0 },
  brand: { display: "flex", alignItems: "center", gap: 10, color: "#fffaf5", textDecoration: "none", fontFamily: "Fraunces, serif", fontSize: 23, fontWeight: 700, padding: "0 10px 38px" },
  brandMark: { display: "grid", placeItems: "center", width: 34, height: 34, background: "#9a6a45", borderRadius: 10, color: "#fff", fontSize: 19 },
  sidebarLabel: { color: "#a89a91", fontSize: 10, letterSpacing: "0.14em", fontWeight: 800, padding: "0 12px", margin: "0 0 10px" },
  nav: { display: "grid", gap: 5 },
  navItem: { display: "flex", alignItems: "center", gap: 12, border: 0, borderRadius: 10, padding: "12px 13px", background: "transparent", color: "#bcaea4", textAlign: "left", fontSize: 13, cursor: "pointer" },
  navItemActive: { background: "#9a6a45", color: "#fff" },
  sidebarBottom: { marginTop: "auto" },
  securityNote: { display: "flex", gap: 8, color: "#a89a91", fontSize: 11, lineHeight: 1.4, padding: "14px 12px", borderTop: "1px solid #493b32" },
  logout: { display: "flex", alignItems: "center", gap: 10, width: "100%", border: 0, background: "transparent", color: "#e1c2ac", padding: "12px", cursor: "pointer", fontSize: 13 },
  main: { flex: 1, minWidth: 0, padding: "30px clamp(20px, 4vw, 52px)" },
  topbar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, marginBottom: 32 },
  eyebrow: { color: "#9a6a45", fontSize: 10, letterSpacing: "0.14em", fontWeight: 800, margin: "0 0 8px" },
  pageTitle: { fontFamily: "Fraunces, serif", fontSize: "clamp(28px, 3vw, 40px)", margin: 0, fontWeight: 600 },
  topActions: { display: "flex", alignItems: "center", gap: 12 },
  email: { color: "#76665d", fontSize: 13 },
  avatar: { width: 38, height: 38, borderRadius: "50%", border: 0, background: "#9a6a45", color: "#fff", fontWeight: 800, cursor: "pointer" },
  error: { display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fff1ef", border: "1px solid #f0c4bd", color: "#9e3b31", padding: "12px 14px", borderRadius: 10, marginBottom: 20, fontSize: 13 },
  close: { border: 0, background: "transparent", color: "inherit", cursor: "pointer" },
  stats: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 15, marginBottom: 24 },
  statCard: { display: "flex", alignItems: "center", gap: 14, padding: 18, background: "#fff", border: "1px solid #e8dfd8", borderRadius: 14, boxShadow: "0 8px 24px rgba(42,33,29,0.04)" },
  statIcon: { display: "grid", placeItems: "center", width: 40, height: 40, color: "#9a6a45", background: "#f5ebe4", borderRadius: 10 },
  statLabel: { color: "#88776c", fontSize: 11, margin: "0 0 5px" },
  statValue: { fontFamily: "Fraunces, serif", fontSize: 26 },
  contentCard: { background: "#fff", border: "1px solid #e8dfd8", borderRadius: 16, overflow: "hidden", boxShadow: "0 8px 30px rgba(42,33,29,0.04)" },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, padding: "24px 24px 20px" },
  sectionTitle: { margin: 0, fontFamily: "Fraunces, serif", fontSize: 25 },
  primary: { display: "inline-flex", alignItems: "center", gap: 8, border: 0, borderRadius: 9, background: "#2a211d", color: "#fff", padding: "11px 15px", fontWeight: 700, cursor: "pointer", fontSize: 12 },
  secondary: { border: "1px solid #cdbdb1", borderRadius: 9, background: "#fff", color: "#4b3930", padding: "11px 15px", fontWeight: 700, cursor: "pointer", fontSize: 12 },
  toolbar: { display: "flex", gap: 10, padding: "0 24px 18px", borderBottom: "1px solid #eee8e3" },
  search: { display: "flex", alignItems: "center", gap: 8, flex: 1, maxWidth: 440, border: "1px solid #ded3cb", borderRadius: 9, padding: "0 12px", color: "#937e70" },
  searchInput: {}, 
  select: { border: "1px solid #ded3cb", borderRadius: 9, background: "#fff", color: "#4b3930", padding: "0 12px", minHeight: 40 },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 760 },
  empty: { padding: 40, textAlign: "center", color: "#88776c", fontSize: 13 },
  restaurantCell: { display: "flex", alignItems: "center", gap: 12 },
  restaurantIcon: { display: "grid", placeItems: "center", width: 36, height: 36, borderRadius: 9, color: "#9a6a45", background: "#f5ebe4" },
  owner: { display: "block", fontSize: 13, fontWeight: 600 },
  tableSmall: { color: "#88776c", fontSize: 12 },
  rowActions: { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8 },
  linkButton: { display: "inline-flex", alignItems: "center", gap: 3, border: 0, background: "transparent", color: "#7a5035", fontWeight: 700, cursor: "pointer", fontSize: 12 },
  deleteButton: { display: "grid", placeItems: "center", border: 0, background: "#fff1ef", color: "#a33d32", borderRadius: 7, padding: 8, cursor: "pointer" },
  status: { display: "inline-flex", alignItems: "center", gap: 6, color: "#3d7853", background: "#edf7ef", borderRadius: 20, padding: "5px 9px", fontSize: 11, textTransform: "capitalize" },
  placeholder: { minHeight: 360, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#fff", border: "1px solid #e8dfd8", borderRadius: 16, color: "#88776c", textAlign: "center" },
  placeholderActions: { display: "flex", gap: 10, marginTop: 16 },
};
