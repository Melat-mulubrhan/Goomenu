import  { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BACKEND, authHeaders, readApiJson } from '../lib/config';

const AttendanceReview = () => {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [filter, setFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [restaurant, setRestaurant] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
  const [loadError, setLoadError] = useState('');

  const loadPhotos = useCallback(async (active = true) => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}`, {
        headers: authHeaders(),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success || !Array.isArray(data.records)) {
        throw new Error(data.message || 'Attendance photos could not be loaded.');
      }
      const records = data.records.flatMap((record) => {
        const common = {
          recordId: record.id,
          employeeName: record.staff_name || record.staffName || 'Staff',
          employeeRole: record.staff_role || record.staffRole || 'Staff',
          date: record.date || String(record.timestamp || '').slice(0, 10),
          verifiedBy: 'staff',
        };
        return [
          ...(record.photo ? [{
            ...common,
            id: `${record.id}:check-in`,
            photoType: 'check-in',
            action: 'check-in',
            photo: record.photo,
            timestamp: record.check_in_at || record.timestamp,
            time: record.checkInTime || record.time,
          }] : []),
          ...(record.check_out_photo ? [{
            ...common,
            id: `${record.id}:check-out`,
            photoType: 'check-out',
            action: 'check-out',
            photo: record.check_out_photo,
            timestamp: record.check_out_at || record.checkOutTimestamp,
            time: record.checkOutTime,
          }] : []),
        ];
      }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      if (active) setPhotos(records);
    } catch (error) {
      if (active) setLoadError(error.message || 'Attendance photos could not be loaded.');
    } finally {
      if (active) setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    let active = true;
    fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`)
      .then(readApiJson)
      .then((data) => { if (active) setRestaurant(data); })
      .catch((error) => { if (active) setLoadError(error.message || 'Restaurant could not be loaded.'); });
    loadPhotos(active);
    return () => { active = false; };
  }, [restaurantId, loadPhotos]);

  const refreshPhotos = () => {
    loadPhotos();
  };

  const deletePhoto = async (photo) => {
    if (!confirm('Delete this attendance photo?')) return;
    try {
      const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}/${encodeURIComponent(photo.recordId)}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'delete-photo', photoType: photo.photoType }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Attendance photo could not be deleted.');
      await loadPhotos();
    } catch (error) {
      setLoadError(error.message || 'Attendance photo could not be deleted.');
    }
  };

  const deleteAllPhotos = async () => {
    if (!confirm('Delete ALL attendance photos?')) return;
    try {
      const recordIds = [...new Set(photos.map((photo) => photo.recordId))];
      for (const recordId of recordIds) {
        const response = await fetch(`${BACKEND}/api/attendance/${encodeURIComponent(restaurantId)}/${encodeURIComponent(recordId)}`, {
          method: 'PATCH',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ action: 'delete-photo' }),
        });
        const data = await readApiJson(response);
        if (!response.ok || !data.success) throw new Error(data.message || `Attendance photo for ${recordId} could not be deleted.`);
      }
      await loadPhotos();
    } catch (error) {
      setLoadError(error.message || 'Attendance photos could not be deleted.');
    }
  };

  const filteredPhotos = photos.filter(photo => {
    if (filter !== 'all' && photo.action !== filter) return false;
    if (dateFilter && !photo.date.includes(dateFilter)) return false;
    return true;
  });

  const totalPhotos = photos.length;
  const checkIns = photos.filter(p => p.action === 'check-in').length;
  const checkOuts = photos.filter(p => p.action === 'check-out').length;
  const todayPhotos = photos.filter(p => p.date === new Date().toISOString().split('T')[0]).length;

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>Loading photos...</div>
      </div>
    );
  }

  return (
    <div style={{ ...styles.container, background: isDarkMode ? '#211914' : '#F7F3EE' }}>
      {loadError && <p role="alert" style={{ color: '#A33D32', marginBottom: 16 }}>{loadError}</p>}
      <style>{`
        @media (max-width: 700px) {
          .attendance-header-actions { width: 100%; }
          .attendance-header-actions button { flex: 1; justify-content: center; }
          .attendance-filter-count { width: 100%; margin-left: 0 !important; }
        }
      `}</style>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={{ ...styles.title, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
            <span>📸</span> Attendance Photos
          </h1>
          <p style={{ ...styles.subtitle, color: isDarkMode ? '#C9B6A5' : '#806B5C' }}>
            {restaurant?.name || 'Restaurant'} • {photos.length} photos captured
          </p>
        </div>
        <div className="attendance-header-actions" style={styles.headerActions}>
          <button style={styles.refreshBtn} onClick={refreshPhotos}>
            <span>🔄</span> Refresh
          </button>
          {photos.length > 0 && (
            <button style={styles.clearBtn} onClick={deleteAllPhotos}>
              <span>🗑️</span> Clear All
            </button>
          )}
          <button style={styles.backBtn} onClick={() => navigate(`/owner/${restaurantId}`)}>
            <span>←</span> Back to Dashboard
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={styles.stats}>
        <div style={{ ...styles.statCard, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
          <span style={styles.statNumber}>{totalPhotos}</span>
          <span style={styles.statLabel}>Total Photos</span>
        </div>
        <div style={{ ...styles.statCard, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
          <span style={styles.statNumber}>{checkIns}</span>
          <span style={styles.statLabel}>Check-ins</span>
        </div>
        <div style={{ ...styles.statCard, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
          <span style={styles.statNumber}>{checkOuts}</span>
          <span style={styles.statLabel}>Check-outs</span>
        </div>
        <div style={{ ...styles.statCard, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
          <span style={styles.statNumber}>{todayPhotos}</span>
          <span style={styles.statLabel}>Today</span>
        </div>
      </div>

      {/* Filters */}
      <div style={{ ...styles.filters, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Action:</label>
          <select style={styles.filterSelect} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="check-in">Check In</option>
            <option value="check-out">Check Out</option>
          </select>
        </div>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Date:</label>
          <input
            type="date"
            style={styles.filterInput}
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>
        <button style={styles.clearFiltersBtn} onClick={() => { setFilter('all'); setDateFilter(''); }}>
          Clear Filters
        </button>
        <div className="attendance-filter-count" style={styles.filterCount}>
          {filteredPhotos.length} / {photos.length} photos
        </div>
      </div>

      {/* Photo Grid */}
      {filteredPhotos.length === 0 ? (
        <div style={{ ...styles.emptyState, background: isDarkMode ? '#33251D' : '#FFFDF9' }}>
          <span style={styles.emptyIcon}>📸</span>
          <p style={{ ...styles.emptyTitle, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
            {photos.length === 0 ? 'No attendance photos found' : 'No photos match your filters'}
          </p>
          <p style={styles.emptyDesc}>
            {photos.length === 0 
              ? 'Photos will appear here when staff check in with photo verification'
              : 'Try adjusting your filters'}
          </p>
          {photos.length === 0 && (
            <button style={styles.ctaBtn} onClick={() => navigate(`/attendance/${restaurantId}`)}>
              Go to Check-in
            </button>
          )}
        </div>
      ) : (
        <div style={styles.photoGrid}>
          {filteredPhotos.map((photo) => {
            const isCheckIn = photo.action === 'check-in';
            return (
              <div
                key={photo.id}
                style={{ ...styles.photoCard, background: isDarkMode ? '#33251D' : '#FFFDF9' }}
                onClick={() => setSelectedPhoto(photo)}
              >
                <img src={photo.photo} alt={photo.employeeName} style={styles.photoImg} />
                <button 
                  style={styles.photoDelete}
                  onClick={(e) => {
                    e.stopPropagation();
                    deletePhoto(photo);
                  }}
                >
                  ✕
                </button>
                <div style={styles.photoInfo}>
                  <div style={{ ...styles.photoName, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                    {photo.employeeName}
                  </div>
                  <div style={{
                    ...styles.photoBadge,
                    background: isCheckIn ? '#DDEDE0' : '#F4E2D0',
                    color: isCheckIn ? '#477A58' : '#9A6038'
                  }}>
                    {isCheckIn ? '✅ Check In' : '👋 Check Out'}
                  </div>
                  <div style={{ ...styles.photoTime, color: isDarkMode ? '#C9B6A5' : '#806B5C' }}>
                    🕐 {photo.time || new Date(photo.timestamp).toLocaleTimeString()}
                  </div>
                  <div style={{ ...styles.photoDate, color: isDarkMode ? '#A88F7D' : '#9C8878' }}>
                    📅 {photo.date || new Date(photo.timestamp).toLocaleDateString()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {selectedPhoto && (
        <div style={styles.modal} onClick={() => setSelectedPhoto(null)}>
          <div style={{ ...styles.modalContent, background: isDarkMode ? '#33251D' : '#FFFDF9' }} onClick={(e) => e.stopPropagation()}>
            <button style={styles.modalClose} onClick={() => setSelectedPhoto(null)}>✕</button>
            <img src={selectedPhoto.photo} alt="Full size" style={styles.modalImg} />
            <div style={styles.modalInfo}>
              <h3 style={{ ...styles.modalName, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                {selectedPhoto.employeeName}
              </h3>
              <p style={{ ...styles.modalRole, color: isDarkMode ? '#C9B6A5' : '#806B5C' }}>
                {selectedPhoto.employeeRole || 'Staff'}
              </p>
              <div style={{ ...styles.modalDetail, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                <span>📋</span> Action: {selectedPhoto.action === 'check-in' ? 'Check In' : 'Check Out'}
              </div>
              <div style={{ ...styles.modalDetail, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                <span>🕐</span> Time: {selectedPhoto.time || new Date(selectedPhoto.timestamp).toLocaleString()}
              </div>
              <div style={{ ...styles.modalDetail, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                <span>📅</span> Date: {selectedPhoto.date || new Date(selectedPhoto.timestamp).toLocaleDateString()}
              </div>
              <div style={{ ...styles.modalDetail, color: isDarkMode ? '#FFF9F2' : '#2A1D16' }}>
                <span>✅</span> Verified by: {selectedPhoto.verifiedBy || 'staff'}
              </div>
            </div>
            <div style={styles.modalActions}>
              <button 
                style={styles.modalDeleteBtn}
                onClick={() => {
                  deletePhoto(selectedPhoto);
                  setSelectedPhoto(null);
                }}
              >
                🗑️ Delete
              </button>
              <button style={styles.modalCloseBtn} onClick={() => setSelectedPhoto(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    padding: '42px clamp(16px, 4vw, 64px)',
    maxWidth: '1480px',
    margin: '0 auto',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif",
    transition: 'background 0.3s ease',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '36px',
    flexWrap: 'wrap',
    gap: '22px',
  },
  headerLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  title: {
    fontSize: 'clamp(28px, 3vw, 42px)',
    fontWeight: 800,
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    letterSpacing: '-0.04em',
  },
  subtitle: {
    fontSize: '14px',
    margin: '4px 0 0',
  },
  headerActions: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  refreshBtn: {
    padding: '11px 16px',
    borderRadius: '12px',
    border: '1px solid #CBA98B',
    background: '#FFFDF9',
    color: '#7B4B2D',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  backBtn: {
    padding: '11px 16px',
    borderRadius: '12px',
    border: '1px solid #5E4030',
    background: '#302119',
    color: '#FFF9F2',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  clearBtn: {
    padding: '11px 16px',
    borderRadius: '12px',
    border: 'none',
    background: '#9B5939',
    color: 'white',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '13px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '20px',
    marginBottom: '28px',
  },
  statCard: {
    padding: '24px 20px',
    borderRadius: '18px',
    textAlign: 'center',
    border: '1px solid #E8DED3',
    boxShadow: '0 14px 30px rgba(67,45,32,0.08)',
  },
  statNumber: {
    fontSize: '34px',
    fontWeight: 800,
    color: '#8C542F',
    display: 'block',
  },
  statLabel: {
    fontSize: '12px',
    color: '#806B5C',
    marginTop: '7px',
  },
  filters: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    padding: '20px',
    borderRadius: '18px',
    marginBottom: '28px',
    border: '1px solid #E8DED3',
    alignItems: 'flex-end',
  },
  filterGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '7px',
  },
  filterLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#806B5C',
  },
  filterSelect: {
    padding: '11px 13px',
    borderRadius: '11px',
    border: '1px solid #D9C9BB',
    background: '#F7F1EB',
    color: '#3A281E',
    fontSize: '14px',
    outline: 'none',
  },
  filterInput: {
    padding: '11px 13px',
    borderRadius: '11px',
    border: '1px solid #D9C9BB',
    background: '#F7F1EB',
    color: '#3A281E',
    fontSize: '14px',
    outline: 'none',
  },
  clearFiltersBtn: {
    padding: '11px 16px',
    borderRadius: '11px',
    border: '1px solid #D9C9BB',
    background: 'transparent',
    color: '#806B5C',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
  },
  filterCount: {
    marginLeft: 'auto',
    fontSize: '13px',
    color: '#806B5C',
    padding: '8px 0',
  },
  photoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: '20px',
  },
  photoCard: {
    borderRadius: '18px',
    overflow: 'hidden',
    border: '1px solid #E8DED3',
    boxShadow: '0 12px 28px rgba(67,45,32,0.09)',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    position: 'relative',
  },
  photoImg: {
    width: '100%',
    height: '220px',
    objectFit: 'cover',
  },
  photoInfo: {
    padding: '18px',
  },
  photoName: {
    fontSize: '17px',
    fontWeight: 800,
  },
  photoBadge: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '12px',
    fontSize: '11px',
    fontWeight: 600,
    marginTop: '4px',
  },
  photoTime: {
    fontSize: '11px',
    marginTop: '4px',
  },
  photoDate: {
    fontSize: '11px',
    marginTop: '2px',
  },
  photoDelete: {
    position: 'absolute',
    top: '8px',
    right: '8px',
    background: 'rgba(166,93,59,0.95)',
    border: 'none',
    color: 'white',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    cursor: 'pointer',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0,
    transition: 'opacity 0.2s ease',
  },
  emptyState: {
    padding: '86px 24px',
    textAlign: 'center',
    borderRadius: '18px',
    border: '1px solid #E8DED3',
  },
  emptyIcon: {
    fontSize: '52px',
    color: '#B98965',
    display: 'block',
    marginBottom: '12px',
  },
  emptyTitle: {
    fontSize: '21px',
    fontWeight: 800,
    margin: '0 0 4px 0',
  },
  emptyDesc: {
    fontSize: '14px',
    color: '#806B5C',
    margin: 0,
  },
  ctaBtn: {
    marginTop: '20px',
    padding: '11px 24px',
    borderRadius: '11px',
    border: 'none',
    background: '#8C542F',
    color: 'white',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '14px',
  },
  modal: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(36,26,20,0.78)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '20px',
    backdropFilter: 'blur(8px)',
  },
  modalContent: {
    borderRadius: '18px',
    maxWidth: '600px',
    width: '100%',
    maxHeight: '90vh',
    overflow: 'auto',
    padding: '28px',
    position: 'relative',
  },
  modalClose: {
    position: 'absolute',
    top: '12px',
    right: '12px',
    background: '#A65D3B',
    border: 'none',
    color: 'white',
    fontSize: '18px',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImg: {
    width: '100%',
    borderRadius: '10px',
  },
  modalInfo: {
    marginTop: '16px',
  },
  modalName: {
    fontSize: '20px',
    fontWeight: 700,
    margin: '0 0 4px 0',
  },
  modalRole: {
    fontSize: '14px',
    margin: '0 0 8px 0',
  },
  modalDetail: {
    fontSize: '13px',
    margin: '4px 0',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  modalActions: {
    display: 'flex',
    gap: '8px',
    marginTop: '16px',
    justifyContent: 'flex-end',
  },
  modalDeleteBtn: {
    padding: '8px 16px',
    borderRadius: '8px',
    border: 'none',
    background: '#A65D3B',
    color: 'white',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '13px',
  },
  modalCloseBtn: {
    padding: '8px 16px',
    borderRadius: '10px',
    border: '1px solid #D9C9BB',
    background: 'transparent',
    color: '#3A281E',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 600,
  },
  loading: {
    textAlign: 'center',
    padding: '40px',
    color: '#806B5C',
    fontSize: '18px',
  }
};

export default AttendanceReview;