import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { BACKEND, authHeaders, publicMenuUrl } from "../lib/config";
import 'bootstrap-icons/font/bootstrap-icons.css';

const ember = "#FF7A18";
const gold = "#D4AF7A";

const cream = "#F5F1EA";
const CURRENCY = "ETB";

export default function MenuGenerator() {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem("darkMode") !== "false");
  
  const [foods, setFoods] = useState([]);
  const restaurant = restaurants.find((item) => String(item.id) === String(selectedRestaurantId)) || null;
  const [food, setFood] = useState({
    name: "",
    price: "",
    description: "",
    category: "",
    image: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [savedToast, setSavedToast] = useState(false);
  const [showAddFood, setShowAddFood] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  const [entranceQR, setEntranceQR] = useState("");
  const [showEntranceQR, setShowEntranceQR] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${BACKEND}/api/restaurants`, { headers: authHeaders() });
        const payload = await res.json();
        const list = Array.isArray(payload) ? payload : (payload.restaurants || []);
        const local = JSON.parse(localStorage.getItem("restaurants") || "[]");
        const merged = [...local];
        list.forEach((r) => {
          if (!merged.find((m) => String(m.id) === String(r.id))) merged.push(r);
        });
        if (merged.length) localStorage.setItem("restaurants", JSON.stringify(merged));
        setRestaurants(merged.length ? merged : local);
        const pick = merged.length ? merged : local;
        if (pick.length > 0) setSelectedRestaurantId(String(pick[0].id));
      } catch {
        const stored = JSON.parse(localStorage.getItem("restaurants") || "[]");
        setRestaurants(stored);
        if (stored.length > 0) setSelectedRestaurantId(String(stored[0].id));
      }
    })();
  }, []);

  useEffect(() => {
    if (selectedRestaurantId) {
      setFoods([]);
      setShowEntranceQR(false);
      setEntranceQR("");

      fetch(`${BACKEND}/api/menu/${selectedRestaurantId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data?.foods) {
            setFoods(Array.isArray(data.foods) ? data.foods : []);
          }
        })
        .catch(() => {
          const menuData = JSON.parse(localStorage.getItem(`menu-${selectedRestaurantId}`) || "null");
          if (menuData?.foods) setFoods(menuData.foods);
        });

      const menuUrl = publicMenuUrl(selectedRestaurantId);
      setEntranceQR(menuUrl);
      setShowEntranceQR(true);
    }
  }, [selectedRestaurantId, restaurants]);

  const saveMenuData = async (foodsData) => {
    if (!selectedRestaurantId) return false;

    const menuData = {
      restaurantId: selectedRestaurantId,
      restaurantName: restaurant?.name || "Restaurant",
      menuTitle: "Our Menu",
      foods: foodsData,
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(`menu-${selectedRestaurantId}`, JSON.stringify(menuData));
    localStorage.setItem(`menu-foods-${selectedRestaurantId}`, JSON.stringify(foodsData));

    try {
      const res = await fetch(`${BACKEND}/api/menu/${selectedRestaurantId}`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ foods: foodsData }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.message || "Could not save menu to the server.");
        return false;
      }
      return true;
    } catch {
      setFormError("Cannot reach the menu server. Changes saved locally only.");
      return false;
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setFood({ ...food, image: event.target.result });
    };
    reader.readAsDataURL(file);
  };

  const addFood = async () => {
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

    const finalCategory = food.category || "Uncategorized";

    const newFoods = [...foods, {
      id: Date.now(),
      name: food.name.trim(),
      price,
      category: finalCategory,
      description: food.description?.trim() || "",
      image: food.image || "",
    }];
    setFoods(newFoods);
    const ok = await saveMenuData(newFoods);
    if (!ok) return;
    
    setFood({ name: "", price: "", description: "", category: "", image: "" });
    setShowAddFood(false);
    setSavedToast(false);
    setIsEditing(false);
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setFood({ ...item });
    setFormError("");
    setIsEditing(true);
  };

  const saveEdit = async () => {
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
    const updated = foods.map((f) =>
      f.id === editingId ? { ...f, ...food, name: food.name.trim(), price } : f
    );
    setFoods(updated);
    const ok = await saveMenuData(updated);
    if (!ok) return;
    
    setEditingId(null);
    setFood({ name: "", price: "", description: "", category: "", image: "" });
    setIsEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormError("");
    setFood({ name: "", price: "", description: "", category: "", image: "" });
    setIsEditing(false);
  };

  const removeFood = async (id) => {
    const itemToRemove = foods.find(f => f.id === id);
    if (!confirm(`Delete "${itemToRemove?.name}"?`)) return;
    const updated = foods.filter((f) => f.id !== id);
    setFoods(updated);
    await saveMenuData(updated);
  };

  const saveMasterMenu = async () => {
    if (foods.length === 0) {
      setFormError("Add at least one food item.");
      return;
    }
    if (!selectedRestaurantId) {
      setFormError("Please select a restaurant first.");
      return;
    }

    const ok = await saveMenuData(foods);
    if (!ok) return;
    setFormError("");
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const generateEntranceQR = async () => {
    if (!selectedRestaurantId) {
      alert("Please select a restaurant first!");
      return;
    }

    if (foods.length === 0) {
      alert("Please add at least one food item to the menu first!");
      return;
    }

    await saveMenuData(foods);

    const menuUrl = publicMenuUrl(selectedRestaurantId);
    setEntranceQR(menuUrl);
    setShowEntranceQR(true);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadEntranceQR = () => {
    const canvas = document.getElementById("entrance-qr-code");
    if (canvas) {
      const link = document.createElement("a");
      link.download = `entrance-qr-${restaurant?.name || 'restaurant'}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  const viewGeneratedMenu = () => {
    if (!selectedRestaurantId) {
      alert("Please select a restaurant first!");
      return;
    }
    navigate(`/menu/${selectedRestaurantId}`);
  };

  

  const getThemeColors = () => {
  if (isDarkMode) {
    return {
      bg: '#0F172A',
      cardBg: 'rgba(255,255,255,0.05)',
      border: 'rgba(255,255,255,0.08)',
      text: cream,
      textSecondary: '#94A3B8',
      inputBg: 'rgba(255,255,255,0.06)',
      selectBg: 'rgba(255,255,255,0.05)',
      selectText: '#F8FAFC',
    };
  } else {
    return {
      bg: '#F8FAFC',
      cardBg: 'rgba(255,255,255,0.9)',
      border: 'rgba(0,0,0,0.08)',
      text: '#0B0B0D',
      textSecondary: '#475569',
      inputBg: 'rgba(0,0,0,0.05)',
      selectBg: '#F5F1EA',
      selectText: '#0B0B0D',
    };
  }
};

  const theme = getThemeColors();

  const categories = {};
  foods.forEach((item) => {
    const cat = item.category || "Uncategorized";
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  });
  const categoryList = Object.keys(categories);

  const breakTextIntoLines = (text) => {
    if (!text) return [];
    if (text.length < 30) return [text.trim()];
    let parts = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (parts.length <= 1) parts = text.split(/[,;]+/).filter(s => s.trim().length > 0);
    if (parts.length <= 1) {
      const words = text.split(' ');
      parts = [];
      let currentLine = '';
      for (const word of words) {
        if ((currentLine + ' ' + word).length > 30) {
          parts.push(currentLine.trim());
          currentLine = word;
        } else {
          currentLine += (currentLine ? ' ' : '') + word;
        }
      }
      if (currentLine.trim().length > 0) parts.push(currentLine.trim());
    }
    return parts.map(p => p.trim()).filter(p => p.length > 0);
  };

  if (!restaurant && selectedRestaurantId) {
    return (
      <div style={styles.container(isDarkMode)}>
        <div style={styles.bgImage}></div>
        <div style={styles.overlayDark}></div>
        <div style={styles.content}>
          <p style={{ color: cream, textAlign: 'center', fontSize: '18px' }}>
            <i className="bi bi-exclamation-triangle"></i> Please select a restaurant first.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container(isDarkMode)}>
      <div style={styles.bgImage}></div>
      <div style={styles.overlayDark}></div>

      <div style={styles.content}>
        {/* ===== HEADER ===== */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <div style={styles.brandRow}>
              <span style={styles.brandSeal}>
                <i className="bi bi-shop" style={{ fontSize: '14px', color: '#191410' }}></i>
              </span>
              <span style={styles.brandLabel}>MenuNova · Manage Menu</span>
            </div>
            <h2 style={{ ...styles.title, color: theme.text }}>
              <i className="bi bi-menu-app"></i> Manage Menu
            </h2>
            <p style={{ ...styles.sub, color: theme.textSecondary }}>
              <i className="bi bi-compass"></i> View and manage your menu items
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
           
            <button style={{ ...styles.logoutBtn, color: theme.text }} onClick={() => navigate("/")}>
              <i className="bi bi-house-door"></i> Back
            </button>
          </div>
        </div>

        {/* ===== RESTAURANT SELECTOR ===== */}
<div style={{ ...styles.selectorSection, background: theme.cardBg, borderColor: theme.border }}>
  <div style={styles.selectorRow}>
    <label style={{ ...styles.selectorLabel, color: theme.textSecondary }}>
      <i className="bi bi-building"></i> Select Restaurant:
    </label>
    <select 
      style={{ 
        padding: "10px 16px",
        borderRadius: "10px",
        border: `1px solid ${isDarkMode ? 'rgba(255,255,255,0.1)' : '#D4AF7A'}`,
        fontSize: "14px",
        minWidth: "200px",
        cursor: "pointer",
        transition: "border-color 0.2s ease, background 0.2s ease",
        background: isDarkMode ? 'rgba(255,255,255,0.05)' : '#F5F1EA',
        color: isDarkMode ? '#F8FAFC' : '#0B0B0D',
        WebkitAppearance: "auto",
        appearance: "auto",
      }}
      value={selectedRestaurantId}
      onChange={(e) => {
        setSelectedRestaurantId(e.target.value);
        setShowEntranceQR(false);
        setEntranceQR("");
      }}
    >
      <option 
        value="" 
        style={{ 
          background: isDarkMode ? '#1E293B' : '#F5F1EA', 
          color: isDarkMode ? '#F8FAFC' : '#0B0B0D',
          padding: "8px 12px"
        }}
      >
        -- Select --
      </option>
      {restaurants.map((r) => (
        <option 
          key={r.id} 
          value={String(r.id)}
          style={{ 
            background: isDarkMode ? '#1E293B' : '#F5F1EA', 
            color: isDarkMode ? '#F8FAFC' : '#0B0B0D',
            padding: "8px 12px"
          }}
        >
          {r.name} {r.owner ? `(${r.owner})` : ''}
        </option>
      ))}
    </select>
    {restaurant && (
      <span style={styles.selectedBadge}>
        <i className="bi bi-check-circle"></i> {restaurant.name}
      </span>
    )}
  </div>
</div>

        {restaurant && (
          <>
            {/* ===== TOOLBAR ===== */}
            <div style={styles.toolbar}>
              <div style={styles.toolbarLeft}>
                <button style={styles.addBtn} onClick={() => setShowAddFood(true)}>
                  <i className="bi bi-plus-circle"></i> Add Food
                </button>
                <button style={styles.qrBtn} onClick={generateEntranceQR}>
                  <i className="bi bi-qr-code"></i> Generate QR
                </button>
              </div>
              <div style={styles.toolbarRight}>
                <button style={styles.saveMenuBtn} onClick={saveMasterMenu}>
                  {savedToast ? <><i className="bi bi-check-circle"></i> Saved!</> : <><i className="bi bi-save"></i> Save Menu</>}
                </button>
                <button style={styles.viewBtn} onClick={viewGeneratedMenu}>
                  <i className="bi bi-eye"></i> View Menu
                </button>
              </div>
            </div>

            {formError && <p style={styles.formError}><i className="bi bi-exclamation-circle"></i> {formError}</p>}

            {/* ===== EDIT FORM ===== */}
            {isEditing && (
              <div style={{ ...styles.editForm, background: theme.cardBg, borderColor: theme.border }}>
                <div style={styles.editFormHeader}>
                  <h4 style={{ ...styles.editFormTitle, color: theme.text }}>
                    <i className="bi bi-pencil-square"></i> Editing: {food.name}
                  </h4>
                  <button style={styles.editFormClose} onClick={cancelEdit}>
                    <i className="bi bi-x"></i>
                  </button>
                </div>
                <div style={styles.editFormBody}>
                  <input
                    style={{ ...styles.input, color: theme.text, background: theme.inputBg, borderColor: theme.border }}
                    placeholder="Food Name *"
                    value={food.name}
                    onChange={(e) => setFood({ ...food, name: e.target.value })}
                  />
                  <input
                    style={{ ...styles.input, color: theme.text, background: theme.inputBg, borderColor: theme.border }}
                    placeholder="Price *"
                    value={food.price}
                    onChange={(e) => setFood({ ...food, price: e.target.value })}
                  />
                  <input
                    style={{ ...styles.input, color: theme.text, background: theme.inputBg, borderColor: theme.border }}
                    placeholder="Category"
                    value={food.category}
                    onChange={(e) => setFood({ ...food, category: e.target.value })}
                  />
                  <textarea
                    style={{ ...styles.textarea, color: theme.text, background: theme.inputBg, borderColor: theme.border }}
                    placeholder="Description"
                    value={food.description}
                    onChange={(e) => setFood({ ...food, description: e.target.value })}
                    rows={2}
                  />
                  <div style={styles.uploadWrapper}>
                    <label style={{ ...styles.uploadLabel, color: theme.textSecondary, borderColor: theme.border }}>
                      <i className="bi bi-image"></i> Upload Image
                      <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />
                    </label>
                    {food.image && <img src={food.image} alt="preview" style={styles.previewImg} />}
                  </div>
                  <div style={styles.editFormActions}>
                    <button style={styles.saveEditBtn} onClick={saveEdit}>
                      <i className="bi bi-save"></i> Update
                    </button>
                    <button style={{ ...styles.cancelBtn, color: theme.textSecondary }} onClick={cancelEdit}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ===== ENTRANCE QR ===== */}
            {showEntranceQR && entranceQR && (
              <div style={{ ...styles.entranceQRCard, background: theme.cardBg, borderColor: theme.border }}>
                <div style={styles.entranceQRHeader}>
                  <h4 style={{ ...styles.entranceQRTitle, color: theme.text }}>
                    <i className="bi bi-qr-code"></i> Entrance QR
                  </h4>
                  <span style={styles.entranceQRBadge}>Main Entrance</span>
                </div>
                <div style={styles.entranceQRContent}>
                  <div style={styles.entranceQRCode}>
                    <QRCodeSVG
                      id="entrance-qr-code"
                      value={entranceQR}
                      size={120}
                      level="H"
                      includeMargin={true}
                      bgColor="#FFFFFF"
                      fgColor="#000000"
                    />
                  </div>
                  <div style={styles.entranceQRInfo}>
                    <p style={{ ...styles.entranceQRUrl, color: theme.textSecondary }}>
                      {entranceQR}
                    </p>
                    <div style={styles.entranceQRActions}>
                      <button style={{ ...styles.qrActionBtn, ...styles.qrCopyBtn }} onClick={() => copyToClipboard(entranceQR)}>
                        {copied ? 'Copied!' : 'Copy Link'}
                      </button>
                      <button style={{ ...styles.qrActionBtn, ...styles.qrDownloadBtn }} onClick={downloadEntranceQR}>
                        Download
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== MENU DISPLAY - FIXED ===== */}
            <div style={{ ...styles.menuDisplay, background: theme.cardBg, borderColor: theme.border }}>
              <div style={styles.menuHeader}>
                <h3 style={{ ...styles.menuTitle, color: theme.text }}>
                  <i className="bi bi-shop"></i> {restaurant.name}
                </h3>
                <span style={styles.menuCount}>{foods.length} items</span>
              </div>

              {foods.length === 0 ? (
                <div style={styles.emptyMenu}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>🍽️</div>
                  <p style={{ color: theme.textSecondary }}>No items yet. Click "Add Food" to create your menu!</p>
                </div>
              ) : (
                // ===== LOOP THROUGH CATEGORIES =====
                Object.entries(categories).map(([category, items]) => (
                  <div key={category} style={styles.categoryGroup}>
                    <h4 style={{ ...styles.categoryTitle, color: gold }}>
                      <i className="bi bi-tag"></i> {category}
                    </h4>
                    <div style={styles.itemsGrid}>
                      {items.map((item) => {
                        const descriptionLines = breakTextIntoLines(item.description);
                        return (
                          <div key={item.id} style={styles.menuCard}>
                            {item.image && (
                              <img src={item.image} alt={item.name} style={styles.cardImage} />
                            )}
                            <div style={styles.cardContent}>
                              <div style={styles.cardHeader}>
                                <h3 style={styles.itemName}>{item.name}</h3>
                                <span style={styles.itemPrice}>{CURRENCY}{parseFloat(item.price).toFixed(2)}</span>
                              </div>
                              {item.description && (
                                <div style={styles.itemDescription}>
                                  {descriptionLines.map((line, idx) => (
                                    <p key={idx} style={styles.descriptionLine}>• {line}</p>
                                  ))}
                                </div>
                              )}
                              <div style={styles.cardActions}>
                                <button 
                                  style={styles.editBtn} 
                                  onClick={() => startEdit(item)}
                                >
                                  <i className="bi bi-pencil"></i> Edit
                                </button>
                                <button 
                                  style={styles.deleteBtn} 
                                  onClick={() => removeFood(item.id)}
                                >
                                  <i className="bi bi-trash"></i> Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ===== STATS ===== */}
            <div style={{ ...styles.statsBar, background: theme.cardBg, borderColor: theme.border }}>
              <div style={styles.statItem}>
                <span style={{ ...styles.statItemLabel, color: theme.textSecondary }}>
                  <i className="bi bi-egg-fried"></i> Items
                </span>
                <span style={{ ...styles.statItemValue, color: theme.text }}>{foods.length}</span>
              </div>
              <div style={styles.statItem}>
                <span style={{ ...styles.statItemLabel, color: theme.textSecondary }}>
                  <i className="bi bi-tags"></i> Categories
                </span>
                <span style={{ ...styles.statItemValue, color: theme.text }}>{categoryList.length}</span>
              </div>
              <div style={styles.statItem}>
                <span style={{ ...styles.statItemLabel, color: theme.textSecondary }}>
                  <i className="bi bi-currency-exchange"></i> ETB
                </span>
                <span style={{ ...styles.statItemValue, color: theme.text }}>
                  {CURRENCY}{foods.reduce((sum, f) => sum + parseFloat(f.price || 0), 0).toFixed(2)}
                </span>
              </div>
              <div style={styles.statItem}>
                <span style={{ ...styles.statItemLabel, color: theme.textSecondary }}>
                  <i className="bi bi-calculator"></i> Avg
                </span>
                <span style={{ ...styles.statItemValue, color: theme.text }}>
                  {CURRENCY}{(foods.length > 0 ? (foods.reduce((sum, f) => sum + parseFloat(f.price || 0), 0) / foods.length).toFixed(2) : '0.00')}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ===== ADD FOOD MODAL ===== */}
      {showAddFood && (
        <div style={styles.modalOverlay} onClick={() => setShowAddFood(false)}>
          <div style={{ ...styles.modal, background: isDarkMode ? '#1A1A1E' : '#FFFFFF', borderColor: theme.border }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={{ ...styles.modalTitle, color: theme.text }}>
                <i className="bi bi-plus-circle"></i> Add Food
              </h3>
              <button style={{ ...styles.modalClose, color: theme.textSecondary }} onClick={() => setShowAddFood(false)}>
                <i className="bi bi-x"></i>
              </button>
            </div>
            <input style={{ ...styles.modalInput, color: theme.text, background: theme.inputBg, borderColor: theme.border }} placeholder="Food Name *" value={food.name} onChange={(e) => setFood({ ...food, name: e.target.value })} />
            <input style={{ ...styles.modalInput, color: theme.text, background: theme.inputBg, borderColor: theme.border }} placeholder="Price *" value={food.price} onChange={(e) => setFood({ ...food, price: e.target.value })} />
            <input style={{ ...styles.modalInput, color: theme.text, background: theme.inputBg, borderColor: theme.border }} placeholder="Category" value={food.category} onChange={(e) => setFood({ ...food, category: e.target.value })} />
            <textarea style={{ ...styles.modalInput, color: theme.text, background: theme.inputBg, borderColor: theme.border }} placeholder="Description" value={food.description} onChange={(e) => setFood({ ...food, description: e.target.value })} rows={2} />
            <label style={{ ...styles.fileLabel, color: theme.textSecondary, borderColor: theme.border }}>
              <i className="bi bi-image"></i> Upload Image
              <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />
            </label>
            {food.image && <img src={food.image} alt="preview" style={{ width: '60px', height: '60px', borderRadius: '8px', objectFit: 'cover', marginTop: '6px' }} />}
            <div style={styles.modalActions}>
              <button style={{ ...styles.modalBtn, ...styles.modalBtnSecondary, color: theme.textSecondary }} onClick={() => { setShowAddFood(false); setFood({ name: "", price: "", description: "", category: "", image: "" }); }}>
                Cancel
              </button>
              <button style={{ ...styles.modalBtn, ...styles.modalBtnPrimary }} onClick={addFood}>
                <i className="bi bi-plus-circle"></i> Add
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css');
        
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .menu-card {
          animation: fadeInUp 0.3s ease forwards;
        }
        .menu-card:nth-child(2) { animation-delay: 0.05s; }
        .menu-card:nth-child(3) { animation-delay: 0.1s; }
        .menu-card:nth-child(4) { animation-delay: 0.15s; }
        input:focus, textarea:focus, select:focus {
          border-color: rgba(212,175,122,0.55) !important;
          background: rgba(255,255,255,0.08) !important;
          outline: none;
        }
        ::-webkit-scrollbar {
          width: 4px;
        }
        ::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.05);
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(212,175,122,0.3);
          border-radius: 2px;
        }
        .bi {
          font-size: 1.1em;
          vertical-align: middle;
          margin-right: 4px;
        }
        button .bi {
          margin-right: 6px;
        }
      `}</style>
    </div>
  );
}

// ============================================
// ===== STYLES =====
// ============================================
const styles = {
  container: (isDarkMode) => ({
    minHeight: "100vh",
    width: "100vw",
    position: "relative",
    fontFamily: "'Inter', Arial, sans-serif",
    backgroundColor: isDarkMode ? '#0F172A' : '#F8FAFC',
  }),
  bgImage: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    backgroundImage: "url('/digital-menu.jpg')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    filter: "saturate(0.7) brightness(0.45)",
    zIndex: 0,
  },
  overlayDark: {
    position: "absolute",
    inset: 0,
    background: "rgba(11,11,13,0.72)",
    zIndex: 1,
  },
  content: {
    position: "relative",
    zIndex: 2,
    padding: "32px 40px 60px",
    maxWidth: "1200px",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "24px",
    flexWrap: "wrap",
    gap: "15px",
  },
  headerLeft: {},
  brandRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "6px",
  },
  brandSeal: {
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    background: `linear-gradient(145deg, ${gold}, #B8894F)`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  brandLabel: {
    fontSize: "12.5px",
    fontWeight: 600,
    letterSpacing: "1.5px",
    color: gold,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: "'Fraunces', serif",
    fontSize: "2rem",
    fontWeight: 600,
    margin: 0,
    letterSpacing: "-0.3px",
  },
  sub: {
    margin: "4px 0 0",
    fontSize: "0.95rem",
  },
  logoutBtn: {
    padding: "11px 26px",
    borderRadius: "50px",
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.05)",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: "14px",
    transition: "background 0.2s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  iconBtn: {
    padding: "11px 18px",
    minWidth: "45px",
  },
  noRestaurants: {
    color: "#A79E90",
    fontSize: "13px",
    marginTop: "8px",
  },
  linkBtn: {
    background: "none",
    border: "none",
    color: gold,
    cursor: "pointer",
    fontWeight: 600,
    textDecoration: "underline",
    fontSize: "13px",
  },

  selectorSection: {
    backdropFilter: "blur(14px)",
    border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: "16px",
    padding: "16px 20px",
    marginBottom: "20px",
    boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
  },
  selectorRow: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap",
  },
  selectorLabel: {
    fontSize: "14px",
    fontWeight: 500,
  },
   selectorSelect: {
  padding: "10px 16px",
  borderRadius: "10px",
  border: "1px solid rgba(255,255,255,0.09)",
  fontSize: "14px",
  minWidth: "200px",
  cursor: "pointer",
  transition: "border-color 0.2s ease, background 0.2s ease",
  background: "#F5F1EA",
  color: "#0B0B0D",
  WebkitAppearance: "auto",
  appearance: "auto",
  // For dark mode override
  '&.dark-mode': {
    background: 'rgba(255,255,255,0.05)',
    color: '#F8FAFC',
  },
},
selectorOption: {
  padding: "8px 12px",
  background: "#F5F1EA",
  color: "#0B0B0D",
},
  selectedBadge: {
    color: "#10B981",
    fontSize: "13px",
    fontWeight: 600,
    padding: "4px 12px",
    borderRadius: "20px",
    background: "rgba(16,185,129,0.15)",
  },

  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
    flexWrap: "wrap",
    gap: "10px",
  },
  toolbarLeft: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },
  toolbarRight: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },

  addBtn: {
    padding: "10px 20px",
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(135deg, #3fae6f, #2c8a56)",
    color: "#fff",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "transform 0.15s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  qrBtn: {
    padding: "10px 20px",
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(135deg, #8B5CF6, #6D28D9)",
    color: "#fff",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "transform 0.15s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  saveMenuBtn: {
    padding: "10px 24px",
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(135deg, #3b82f6, #2563eb)",
    color: "#fff",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "transform 0.15s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  viewBtn: {
    padding: "10px 24px",
    borderRadius: "10px",
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.05)",
    color: cream,
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.2s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },

  editForm: {
    marginBottom: "20px",
    padding: "20px",
    borderRadius: "16px",
    border: "1px solid rgba(255,255,255,0.07)",
    backdropFilter: "blur(14px)",
    animation: "slideDown 0.3s ease",
  },
  editFormHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
  },
  editFormTitle: {
    fontSize: "16px",
    fontWeight: 600,
    margin: 0,
  },
  editFormClose: {
    background: "none",
    border: "none",
    fontSize: "20px",
    cursor: "pointer",
    color: "#94A3B8",
    padding: "4px",
  },
  editFormBody: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  editFormActions: {
    display: "flex",
    gap: "8px",
    marginTop: "4px",
  },

  entranceQRCard: {
    marginBottom: "20px",
    padding: "16px 20px",
    borderRadius: "16px",
    border: "1px solid rgba(255,255,255,0.07)",
    backdropFilter: "blur(14px)",
  },
  entranceQRHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
  },
  entranceQRTitle: {
    fontSize: "14px",
    fontWeight: 600,
    margin: 0,
  },
  entranceQRBadge: {
    fontSize: "10px",
    fontWeight: 600,
    padding: "2px 10px",
    borderRadius: "12px",
    background: "rgba(16,185,129,0.15)",
    color: "#10B981",
  },
  entranceQRContent: {
    display: "flex",
    gap: "16px",
    flexWrap: "wrap",
    alignItems: "center",
  },
  entranceQRCode: {
    padding: "8px",
    background: "#FFFFFF",
    borderRadius: "8px",
    flexShrink: 0,
  },
  entranceQRInfo: {
    flex: 1,
    minWidth: "150px",
  },
  entranceQRUrl: {
    fontSize: "11px",
    wordBreak: "break-all",
    marginBottom: "8px",
  },
  entranceQRActions: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },
  qrActionBtn: {
    padding: "6px 14px",
    borderRadius: "6px",
    border: "none",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "transform 0.15s ease",
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },
  qrCopyBtn: {
    background: "linear-gradient(135deg, #3B82F6, #2563EB)",
    color: "#fff",
  },
  qrDownloadBtn: {
    background: "linear-gradient(135deg, #10B981, #059669)",
    color: "#fff",
  },

  // ===== MENU DISPLAY - FIXED =====
  menuDisplay: {
    borderRadius: "16px",
    padding: "24px",
    border: "1px solid rgba(255,255,255,0.07)",
    backdropFilter: "blur(14px)",
    marginBottom: "16px",
  },
  menuHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    paddingBottom: "12px",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
  },
  menuTitle: {
    fontFamily: "'Fraunces', serif",
    fontSize: "1.8rem",
    fontWeight: 700,
    margin: 0,
  },
  menuCount: {
    fontSize: "12px",
    color: "#94A3B8",
    padding: "2px 12px",
    borderRadius: "12px",
    background: "rgba(255,255,255,0.05)",
  },
  emptyMenu: {
    textAlign: "center",
    padding: "40px 20px",
  },
  categoryGroup: {
    marginBottom: "24px",
  },
  categoryTitle: {
    fontFamily: "'Fraunces', serif",
    fontSize: "1.2rem",
    fontWeight: 600,
    margin: "0 0 12px",
    paddingBottom: "6px",
    borderBottom: `2px solid ${gold}25`,
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  itemsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr",
    gap: "10px",
  },

  menuCard: {
    display: "flex",
    gap: "14px",
    padding: "14px 18px",
    borderRadius: "12px",
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.05)",
    transition: "all 0.2s ease",
    "&:hover": {
      background: "rgba(255,255,255,0.06)",
      borderColor: `${gold}40`,
    },
  },
  cardImage: {
    width: "80px",
    height: "80px",
    borderRadius: "8px",
    objectFit: "cover",
    flexShrink: 0,
  },
  cardContent: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    gap: "4px",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "8px",
    flexWrap: "wrap",
  },
  itemName: {
    fontSize: "16px",
    fontWeight: 600,
    color: cream,
    margin: 0,
  },
  itemPrice: {
    fontSize: "15px",
    fontWeight: 700,
    color: ember,
    whiteSpace: "nowrap",
  },
  itemDescription: {
    margin: "2px 0",
  },
  descriptionLine: {
    color: "#8A7E70",
    fontSize: "12px",
    lineHeight: "1.5",
    margin: "1px 0",
    wordBreak: "break-word",
    display: "block",
  },
  cardActions: {
    display: "flex",
    gap: "8px",
    marginTop: "6px",
  },
  editBtn: {
    padding: "4px 14px",
    borderRadius: "6px",
    border: "none",
    background: "rgba(37,99,235,0.15)",
    color: "#2563EB",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "4px",
    transition: "all 0.2s ease",
    "&:hover": {
      background: "rgba(37,99,235,0.25)",
      transform: "scale(1.02)",
    },
  },
  deleteBtn: {
    padding: "4px 14px",
    borderRadius: "6px",
    border: "none",
    background: "rgba(239,68,68,0.15)",
    color: "#EF4444",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "4px",
    transition: "all 0.2s ease",
    "&:hover": {
      background: "rgba(239,68,68,0.25)",
      transform: "scale(1.02)",
    },
  },

  input: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.09)",
    fontSize: "14px",
    boxSizing: "border-box",
    outline: "none",
    transition: "border-color 0.2s ease, background 0.2s ease",
    fontFamily: "'Inter', sans-serif",
  },
  textarea: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.09)",
    fontSize: "14px",
    boxSizing: "border-box",
    outline: "none",
    minHeight: "56px",
    resize: "vertical",
    fontFamily: "'Inter', sans-serif",
    transition: "border-color 0.2s ease, background 0.2s ease",
  },
  formError: {
    color: "#F0857A",
    fontSize: "13px",
    marginBottom: "10px",
    fontWeight: 500,
  },
  cancelBtn: {
    padding: "10px 20px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.1)",
    background: "transparent",
    fontSize: "14px",
    cursor: "pointer",
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    justifyContent: "center",
  },
  saveEditBtn: {
    padding: "10px 20px",
    borderRadius: "8px",
    border: "none",
    background: `linear-gradient(135deg, ${ember}, ${gold})`,
    color: "#191410",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    justifyContent: "center",
  },

  uploadWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },
  uploadLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "8px 16px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.09)",
    background: "rgba(255,255,255,0.03)",
    cursor: "pointer",
    fontSize: "13px",
    transition: "border-color 0.2s ease, color 0.2s ease",
  },
  previewImg: {
    width: "40px",
    height: "40px",
    objectFit: "cover",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.09)",
  },

  statsBar: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "12px",
    padding: "14px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.05)",
  },
  statItem: {
    textAlign: "center",
  },
  statItemLabel: {
    display: "block",
    fontSize: "11px",
    fontWeight: 500,
  },
  statItemValue: {
    fontSize: "18px",
    fontWeight: 700,
    fontFamily: "'Fraunces', serif",
  },

  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.7)",
    zIndex: 9999,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backdropFilter: "blur(8px)",
    animation: "nova-fade-up 0.3s ease",
  },
  modal: {
    borderRadius: "16px",
    maxWidth: "480px",
    width: "100%",
    maxHeight: "90vh",
    overflow: "auto",
    boxShadow: "0 24px 80px rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.06)",
    padding: "24px",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },
  modalTitle: {
    fontFamily: "'Fraunces', serif",
    fontSize: "1.1rem",
    fontWeight: 600,
    margin: 0,
  },
  modalClose: {
    background: "none",
    border: "none",
    fontSize: "20px",
    cursor: "pointer",
    padding: "4px",
  },
  modalInput: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.08)",
    fontSize: "14px",
    outline: "none",
    fontFamily: "'Inter', sans-serif",
    marginBottom: "10px",
    boxSizing: "border-box",
  },
  modalActions: {
    display: "flex",
    gap: "8px",
    justifyContent: "flex-end",
    marginTop: "4px",
  },
  modalBtn: {
    padding: "10px 20px",
    borderRadius: "8px",
    border: "none",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: "14px",
    transition: "all 0.2s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  modalBtnPrimary: {
    background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
    color: "#FFFFFF",
  },
  modalBtnSecondary: {
    background: "rgba(255,255,255,0.05)",
  },
  fileLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "8px 16px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 500,
    marginBottom: "10px",
  },
};