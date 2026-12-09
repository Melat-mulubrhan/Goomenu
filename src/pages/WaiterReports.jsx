 import  { useState, useEffect, useMemo } from 'react';
import { useTranslation } from '../context/useTranslation';
 import { BACKEND, authHeaders } from "../lib/config";

function SectionToolbar({ t, btn, onExportCSV, onExportJSON, onPrint, onDelete, deleteLabel }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
      {onExportCSV && <button style={btn('#0EA5E9')} onClick={onExportCSV}><i className="bi bi-filetype-csv"></i> {t('csv')}</button>}
      {onExportJSON && <button style={btn('#8B5CF6')} onClick={onExportJSON}><i className="bi bi-filetype-json"></i> {t('json')}</button>}
      {onPrint && <button style={btn('#0F172A')} onClick={onPrint}><i className="bi bi-printer"></i> {t('print')}</button>}
      {onDelete && <button style={btn('#DC2626')} onClick={onDelete}><i className="bi bi-trash"></i> {deleteLabel || t('delete')}</button>}
    </div>
  );
}

export default function WaiterReports({ restaurantId, isDarkMode = false }) {
  const { t } = useTranslation();

  const [calls, setCalls]         = useState([]);
  const [orders, setOrders]       = useState([]);
  const [problems, setProblems]   = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [tab, setTab]             = useState('performance');
  const [dateFilter, setDateFilter] = useState('today');
 useEffect(() => {
  if (!restaurantId) return;

  const fetchReportData = async () => {
    try {
      const [callsRes, ordersRes] = await Promise.all([
        fetch(`${BACKEND}/api/waiter-calls/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() }),
        fetch(`${BACKEND}/api/orders/${encodeURIComponent(restaurantId)}`, { headers: authHeaders() }),
      ]);

      const localCalls = JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || '[]');
      const localOrders = JSON.parse(localStorage.getItem(`waiter-orders-${restaurantId}`) || '[]');
      let backendCalls = [];
      let backendOrders = [];

      if (callsRes.ok) {
        const data = await callsRes.json();
        if (Array.isArray(data)) {
          backendCalls = data.map((call) => ({
            ...call,
            id: String(call.id),
            table: call.table ?? call.table_number,
            requestedAt: call.requestedAt || call.timestamp || call.created_at,
            status: call.status === 'resolved' ? 'completed' : call.status,
          }));
        }
      }

      if (ordersRes.ok) {
        const data = await ordersRes.json();
        if (Array.isArray(data)) {
          backendOrders = data.map((order) => ({
            ...order,
            id: String(order.id),
            waiter: order.waiter || order.assigned_waiter_name || order.assignedTo || 'Unassigned',
            timestamp: order.timestamp || order.created_at,
          }));
        }
      }

      const mergedCalls = [...backendCalls];
      localCalls.forEach((localCall) => {
        if (!mergedCalls.find((call) => String(call.id) === String(localCall.id))) {
          mergedCalls.push(localCall);
        }
      });
      mergedCalls.sort((a, b) =>
        new Date(b.requestedAt || b.timestamp || 0) - new Date(a.requestedAt || a.timestamp || 0)
      );
      setCalls(mergedCalls);
      localStorage.setItem(`waiter-calls-${restaurantId}`, JSON.stringify(mergedCalls));

      const mergedOrders = [...backendOrders];
      localOrders.forEach((localOrder) => {
        if (!mergedOrders.find((order) => String(order.id) === String(localOrder.id))) {
          mergedOrders.push(localOrder);
        }
      });
      setOrders(mergedOrders);
      localStorage.setItem(`waiter-orders-${restaurantId}`, JSON.stringify(mergedOrders));
    } catch (e) {
      console.warn("Waiter report fetch failed:", e);
    }
  };

  fetchReportData();
  const interval = setInterval(fetchReportData, 3000);
  return () => clearInterval(interval);
}, [restaurantId]);
  useEffect(() => {
    const loadAll = () => {
      try {
        setCalls(JSON.parse(localStorage.getItem(`waiter-calls-${restaurantId}`) || '[]'));
        setOrders(JSON.parse(localStorage.getItem(`waiter-orders-${restaurantId}`) || '[]'));
        setProblems(JSON.parse(localStorage.getItem(`order-problems-${restaurantId}`) || '[]'));
        setIncidents(JSON.parse(localStorage.getItem(`incidents-${restaurantId}`) || '[]'));
      } catch (e) {
        console.error('WaiterReports load failed:', e);
      }
    };
    loadAll();
    const iv = setInterval(loadAll, 3000);
    const onUpdate = () => loadAll();
    window.addEventListener('storage', onUpdate);
    window.addEventListener('waiter-calls-updated', onUpdate);
    return () => {
      clearInterval(iv);
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener('waiter-calls-updated', onUpdate);
    };
  }, [restaurantId]);

  const inRange = (iso) => {
    if (!iso) return false;
    if (dateFilter === 'all') return true;
    const d = new Date(iso);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dateFilter === 'today') return d >= today;
    if (dateFilter === 'week')  { const w = new Date(today); w.setDate(w.getDate() - 7); return d >= w; }
    if (dateFilter === 'month') { const m = new Date(today); m.setDate(m.getDate() - 30); return d >= m; }
    return true;
  };

  const fmtTime = (s) => {
    if (!s && s !== 0) return '—';
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };
  const fmtClock = (iso) => iso
    ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';

  const getWaiter = (c) => c.waiter || c.handledBy || c.assignedTo || '—';

  const fCalls     = calls.filter(c => inRange(c.requestedAt || c.timestamp));
  const fOrders    = orders.filter(o => inRange(o.timestamp));
  const fProblems  = problems.filter(p => inRange(p.reportedAt));
  const fIncidents = incidents.filter(i => inRange(i.reportedAt));

  const performance = useMemo(() => {
    const map = {};
    const ensure = (n) => {
      if (!map[n]) map[n] = {
        name: n,
        ordersHandled: 0, ordersCompleted: 0, ordersCancelled: 0,
        callsTotal: 0, callsAccepted: 0, callsCompleted: 0, callsMissed: 0,
        totalResponse: 0, responseCount: 0,
        tables: new Set(),
      };
      return map[n];
    };
    fOrders.forEach(o => {
      const w = ensure(o.waiter || 'Unassigned');
      w.ordersHandled++;
      if (o.status === 'completed') w.ordersCompleted++;
      if (o.status === 'cancelled') w.ordersCancelled++;
    });
    fCalls.forEach(c => {
      const name = c.waiter || c.handledBy || c.assignedTo;
      if (!name) return;
      const w = ensure(name);
      w.callsTotal++;
      if (c.status === 'accepted' || c.status === 'completed' || c.status === 'assigned') w.callsAccepted++;
      if (c.status === 'completed') w.callsCompleted++;
      if (c.status === 'missed') w.callsMissed++;
      if (c.responseTime) { w.totalResponse += c.responseTime; w.responseCount++; }
      if (c.table) w.tables.add(c.table);
    });
    return Object.values(map).map(w => ({
      ...w,
      tables: w.tables.size,
      avgResponse: w.responseCount ? Math.round(w.totalResponse / w.responseCount) : 0,
    })).sort((a, b) => b.callsTotal - a.callsTotal);
  }, [fOrders, fCalls]);

  const theme = {
    bg:      isDarkMode ? '#0F172A' : '#F8FAFC',
    card:    isDarkMode ? '#1E293B' : '#FFFFFF',
    border:  isDarkMode ? '#334155' : '#E2E8F0',
    text:    isDarkMode ? '#F1F5F9' : '#0F172A',
    sub:     isDarkMode ? '#94A3B8' : '#64748B',
    thBg:    isDarkMode ? '#0F172A' : '#F1F5F9',
  };

  const statusColor = {
    pending: '#CA8A04', accepted: '#2563EB', assigned: '#2563EB',
    completed: '#16A34A', missed: '#DC2626', open: '#DC2626', resolved: '#16A34A',
  };
  const priorityColor = { urgent: '#DC2626', high: '#EA580C', normal: '#CA8A04', low: '#16A34A' };

  const statusLabel = (s) => ({
    pending:   t('status_pending'),
    accepted:  t('status_accepted'),
    assigned:  t('status_assigned'),
    completed: t('status_completed'),
    missed:    t('status_missed'),
    open:      t('status_open'),
    resolved:  t('status_resolved'),
  }[s] || s);

  const issueLabel = (v) => ({
    wrong_order:   t('issue_wrong_order'),
    missing_item:  t('issue_missing_item'),
    cancelled:     t('issue_cancelled'),
    kitchen_delay: t('issue_kitchen_delay'),
    unavailable:   t('issue_unavailable'),
    complaint:     t('issue_complaint'),
    payment:       t('issue_payment'),
    other:         t('issue_other'),
  }[v] || v || '—');

  const incidentLabel = (v) => ({
    complaint: t('incident_complaint'),
    equipment: t('incident_equipment'),
    spill:     t('incident_spill'),
    unsafe:    t('incident_unsafe'),
    kitchen:   t('incident_kitchen'),
    pos:       t('incident_pos'),
    qr:        t('incident_qr'),
    staff:     t('incident_staff'),
    cleaning:  t('incident_cleaning'),
  }[v] || v || '—');

  const exportCSV = (rows, filename) => {
    if (!rows.length) return alert(t('nothing_to_export'));
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => {
        const v = r[h] === null || r[h] === undefined ? '' : String(r[h]);
        return `"${v.replace(/"/g, '""')}"`;
      }).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJSON = (data, filename) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printSection = (title, html) => {
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>${title}</title>
      <style>
        body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; padding: 24px; color: #0F172A; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .sub { color: #64748B; font-size: 12px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
        th { background: #F1F5F9; font-weight: 700; }
      </style></head><body>
      <h1>${title}</h1>
      <div class="sub">${t('restaurant_label')} #${restaurantId} — ${t('generated_at')} ${new Date().toLocaleString()}</div>
      ${html}
      </body></html>
    `);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 200);
  };

  const buildTableHTML = (headers, rows) => `
    <table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table>
  `;

  const clearFilteredCalls = () => {
    if (!window.confirm(t('confirm_delete_calls').replace('{n}', fCalls.length))) return;
    const remaining = calls.filter(c => !inRange(c.requestedAt || c.timestamp));
    localStorage.setItem(`waiter-calls-${restaurantId}`, JSON.stringify(remaining));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  };
  const clearFilteredProblems = () => {
    if (!window.confirm(t('confirm_delete_problems').replace('{n}', fProblems.length))) return;
    const remaining = problems.filter(p => !inRange(p.reportedAt));
    localStorage.setItem(`order-problems-${restaurantId}`, JSON.stringify(remaining));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  };
  const clearFilteredIncidents = () => {
    if (!window.confirm(t('confirm_delete_incidents').replace('{n}', fIncidents.length))) return;
    const remaining = incidents.filter(i => !inRange(i.reportedAt));
    localStorage.setItem(`incidents-${restaurantId}`, JSON.stringify(remaining));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  };

  const resolveProblem = (id) => {
    const updated = problems.map(p =>
      p.id === id ? { ...p, status: 'resolved', resolvedAt: new Date().toISOString() } : p
    );
    localStorage.setItem(`order-problems-${restaurantId}`, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  };
  const resolveIncident = (id) => {
    const updated = incidents.map(i =>
      i.id === id ? { ...i, status: 'resolved', resolvedAt: new Date().toISOString() } : i
    );
    localStorage.setItem(`incidents-${restaurantId}`, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('waiter-calls-updated'));
  };

  const cardStyle = { background: theme.card, borderRadius: 12, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', marginBottom: 20 };
  const tableStyle = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
  const thStyle = { textAlign: 'left', padding: 10, background: theme.thBg, fontWeight: 700, color: theme.text, borderBottom: `2px solid ${theme.border}`, fontSize: 12, whiteSpace: 'nowrap' };
  const tdStyle = { padding: 10, borderBottom: `1px solid ${theme.border}`, color: theme.text, whiteSpace: 'nowrap' };
  const btn = (color) => ({ padding: '6px 12px', borderRadius: 6, border: 'none', background: color, color: '#FFF', fontWeight: 600, cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 });

  return (
    <div style={{ background: theme.bg, minHeight: '100vh', padding: 24 }}>
      <h1 style={{ fontSize: 26, fontWeight: 700, color: theme.text, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 10 }}>
        <i className="bi bi-bar-chart-fill" style={{ color: '#2563EB' }}></i>
        {t('waiter_reports_title')}
      </h1>
      <p style={{ color: theme.sub, fontSize: 14, marginBottom: 20 }}>
        {t('restaurant_label')} #{restaurantId} — {t('auto_refresh_note')}
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {[['today', t('today')], ['week', t('last_7_days')], ['month', t('last_30_days')], ['all', t('all_time')]].map(([v, l]) => (
          <button key={v} onClick={() => setDateFilter(v)}
            style={{
              padding: '8px 14px', borderRadius: 8, border: `1px solid ${theme.border}`,
              background: dateFilter === v ? '#2563EB' : theme.card,
              color: dateFilter === v ? '#FFF' : theme.text,
              fontWeight: 600, cursor: 'pointer', fontSize: 13,
            }}>{l}</button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: `2px solid ${theme.border}`, marginBottom: 20, overflowX: 'auto' }}>
        {[
          ['performance', 'person-badge',        t('tab_waiter_performance'), performance.length],
          ['calls',       'telephone',           t('tab_waiter_calls'),       fCalls.length],
          ['problems',    'exclamation-diamond', t('report_order_problems'),  fProblems.length],
          ['incidents',   'exclamation-triangle', t('tab_incidents'),          fIncidents.length],
        ].map(([id, icon, label, count]) => (
          <button key={id} onClick={() => setTab(id)}
            style={{
              padding: '12px 16px', border: 'none', background: 'transparent',
              borderBottom: tab === id ? '3px solid #2563EB' : '3px solid transparent',
              color: tab === id ? '#2563EB' : theme.sub,
              fontWeight: 600, cursor: 'pointer', fontSize: 14, whiteSpace: 'nowrap',
              display: 'inline-flex', alignItems: 'center', gap: 8,
            }}>
            <i className={`bi bi-${icon}`}></i>
            {label} <span style={{ opacity: 0.6 }}>({count})</span>
          </button>
        ))}
      </div>

      {/* PERFORMANCE */}
      {tab === 'performance' && (
        <div style={cardStyle}>
          <SectionToolbar
            t={t}
            btn={btn}
            onExportCSV={() => exportCSV(performance.map(w => ({
              [t('col_waiter')]: w.name,
              [t('col_orders')]: w.ordersHandled,
              [t('col_completed')]: w.ordersCompleted,
              [t('col_cancelled')]: w.ordersCancelled,
              [t('col_calls')]: w.callsTotal,
              [t('col_accepted')]: w.callsAccepted,
              [t('col_missed')]: w.callsMissed,
              [t('col_avg_response')]: fmtTime(w.avgResponse),
              [t('col_tables')]: w.tables,
            })), 'waiter-performance')}
            onExportJSON={() => exportJSON(performance, 'waiter-performance')}
            onPrint={() => printSection(t('report_waiter_performance'),
              buildTableHTML(
                [t('col_waiter'), t('col_orders'), t('col_completed'), t('col_cancelled'), t('col_calls'), t('col_accepted'), t('col_missed'), t('col_avg_response'), t('col_tables')],
                performance.map(w => [w.name, w.ordersHandled, w.ordersCompleted, w.ordersCancelled,
                  w.callsTotal, w.callsAccepted, w.callsMissed,
                  fmtTime(w.avgResponse), w.tables])
              ))}
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead><tr>
                {[t('col_waiter'), t('col_orders'), t('col_completed'), t('col_cancelled'), t('col_calls'), t('col_accepted'), t('col_missed'), t('col_avg_response'), t('col_tables')].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {performance.length === 0 ? (
                  <tr><td colSpan={9} style={{ ...tdStyle, textAlign: 'center', color: theme.sub, padding: 32 }}>
                    <i className="bi bi-inbox" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}></i>
                    {t('no_activity_period')}
                  </td></tr>
                ) : performance.map(w => (
                  <tr key={w.name}>
                    <td style={tdStyle}><strong>{w.name}</strong></td>
                    <td style={tdStyle}>{w.ordersHandled}</td>
                    <td style={{ ...tdStyle, color: '#16A34A' }}>{w.ordersCompleted}</td>
                    <td style={{ ...tdStyle, color: '#DC2626' }}>{w.ordersCancelled}</td>
                    <td style={tdStyle}>{w.callsTotal}</td>
                    <td style={{ ...tdStyle, color: '#2563EB' }}>{w.callsAccepted}</td>
                    <td style={{ ...tdStyle, color: w.callsMissed ? '#DC2626' : theme.sub }}>{w.callsMissed}</td>
                    <td style={tdStyle}>{fmtTime(w.avgResponse)}</td>
                    <td style={tdStyle}>{w.tables}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CALLS */}
      {tab === 'calls' && (
        <div style={cardStyle}>
          <SectionToolbar
            t={t}
            btn={btn}
            onExportCSV={() => exportCSV(fCalls.map(c => ({
              Id: c.id,
              [t('col_table')]: c.table,
              [t('col_waiter')]: getWaiter(c),
              RequestedAt: c.requestedAt || c.timestamp,
              AcceptedAt: c.acceptedAt || '',
              ResponseTimeSec: c.responseTime || '',
              Status: c.status,
            })), 'waiter-calls')}
            onExportJSON={() => exportJSON(fCalls, 'waiter-calls')}
            onPrint={() => printSection(t('report_waiter_calls'),
              buildTableHTML(
                [t('col_table'), t('col_waiter'), t('col_requested'), t('col_accepted'), t('col_response'), t('col_status')],
                fCalls.map(c => [
                  c.table,
                  getWaiter(c),
                  fmtClock(c.requestedAt || c.timestamp),
                  fmtClock(c.acceptedAt),
                  fmtTime(c.responseTime),
                  statusLabel(c.status),
                ])
              ))}
            onDelete={clearFilteredCalls}
            deleteLabel={`${t('delete')} ${fCalls.length} ${t('in_range')}`}
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead><tr>
                {[t('col_table'), t('col_waiter'), t('col_requested'), t('col_accepted'), t('col_response'), t('col_status')].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {fCalls.length === 0 ? (
                  <tr><td colSpan={6} style={{ ...tdStyle, textAlign: 'center', color: theme.sub, padding: 32 }}>
                    <i className="bi bi-inbox" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}></i>
                    {t('no_calls_period')}
                  </td></tr>
                ) : fCalls.map(c => (
                  <tr key={c.id}>
                    <td style={tdStyle}><strong>{t('table')} {c.table}</strong></td>
                    <td style={tdStyle}>{getWaiter(c)}</td>
                    <td style={tdStyle}>{fmtClock(c.requestedAt || c.timestamp)}</td>
                    <td style={tdStyle}>{fmtClock(c.acceptedAt)}</td>
                    <td style={tdStyle}>{fmtTime(c.responseTime)}</td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
                        color: '#FFF', background: statusColor[c.status] || '#94A3B8',
                      }}>{statusLabel(c.status)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROBLEMS */}
      {tab === 'problems' && (
        <div style={cardStyle}>
          <SectionToolbar
            t={t}
            btn={btn}
            onExportCSV={() => exportCSV(fProblems.map(p => ({
              Id: p.id, Order: p.orderNumber, [t('col_table')]: p.table,
              [t('col_issue')]: issueLabel(p.issue),
              [t('col_description')]: p.description || '',
              [t('col_waiter')]: p.waiter,
              ReportedAt: p.reportedAt,
              [t('col_status')]: statusLabel(p.status),
              ResolvedAt: p.resolvedAt || '',
            })), 'order-problems')}
            onExportJSON={() => exportJSON(fProblems, 'order-problems')}
            onPrint={() => printSection(t('report_order_problems'),
              buildTableHTML(
                [t('col_order_hash'), t('col_table'), t('col_issue'), t('col_description'), t('col_reported_by'), t('col_time'), t('col_status')],
                fProblems.map(p => [`#${p.orderNumber}`, p.table, issueLabel(p.issue),
                  p.description || '—', p.waiter, fmtClock(p.reportedAt), statusLabel(p.status)])
              ))}
            onDelete={clearFilteredProblems}
            deleteLabel={`${t('delete')} ${fProblems.length} ${t('in_range')}`}
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead><tr>
                {[t('col_order_hash'), t('col_table'), t('col_issue'), t('col_description'), t('col_reported_by'), t('col_time'), t('col_status'), t('col_action')].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {fProblems.length === 0 ? (
                  <tr><td colSpan={8} style={{ ...tdStyle, textAlign: 'center', color: theme.sub, padding: 32 }}>
                    <i className="bi bi-inbox" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}></i>
                    {t('no_problems_reported')}
                  </td></tr>
                ) : fProblems.map(p => (
                  <tr key={p.id}>
                    <td style={tdStyle}>#{p.orderNumber}</td>
                    <td style={tdStyle}>{t('table')} {p.table}</td>
                    <td style={tdStyle}>{issueLabel(p.issue)}</td>
                    <td style={tdStyle}>{p.description || '—'}</td>
                    <td style={tdStyle}>{p.waiter}</td>
                    <td style={tdStyle}>{fmtClock(p.reportedAt)}</td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
                        color: '#FFF', background: statusColor[p.status],
                      }}>{statusLabel(p.status)}</span>
                    </td>
                    <td style={tdStyle}>
                      {p.status === 'open' && (
                        <button style={btn('#16A34A')} onClick={() => resolveProblem(p.id)}>
                          <i className="bi bi-check-lg"></i> {t('resolve')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INCIDENTS */}
      {tab === 'incidents' && (
        <div style={cardStyle}>
          <SectionToolbar
            t={t}
            btn={btn}
            onExportCSV={() => exportCSV(fIncidents.map(i => ({
              Id: i.id,
              [t('col_type')]: incidentLabel(i.type),
              [t('col_area')]: i.area,
              [t('col_description')]: i.description,
              [t('col_priority')]: i.priority,
              [t('col_waiter')]: i.waiter,
              ReportedAt: i.reportedAt,
              [t('col_status')]: statusLabel(i.status),
              ResolvedAt: i.resolvedAt || '',
            })), 'incidents')}
            onExportJSON={() => exportJSON(fIncidents, 'incidents')}
            onPrint={() => printSection(t('report_incidents'),
              buildTableHTML(
                [t('col_priority'), t('col_type'), t('col_area'), t('col_description'), t('col_reported_by'), t('col_time'), t('col_status')],
                fIncidents.map(i => [i.priority?.toUpperCase(), incidentLabel(i.type), i.area,
                  i.description, i.waiter, fmtClock(i.reportedAt), statusLabel(i.status)])
              ))}
            onDelete={clearFilteredIncidents}
            deleteLabel={`${t('delete')} ${fIncidents.length} ${t('in_range')}`}
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead><tr>
                {[t('col_priority'), t('col_type'), t('col_area'), t('col_description'), t('col_reported_by'), t('col_time'), t('col_status'), t('col_action')].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {fIncidents.length === 0 ? (
                  <tr><td colSpan={8} style={{ ...tdStyle, textAlign: 'center', color: theme.sub, padding: 32 }}>
                    <i className="bi bi-inbox" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}></i>
                    {t('no_incidents_reported')}
                  </td></tr>
                ) : fIncidents.map(i => (
                  <tr key={i.id}>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700,
                        color: '#FFF', background: priorityColor[i.priority] || '#94A3B8',
                      }}>{i.priority?.toUpperCase()}</span>
                    </td>
                    <td style={tdStyle}>{incidentLabel(i.type)}</td>
                    <td style={tdStyle}>{i.area}</td>
                    <td style={tdStyle}>{i.description}</td>
                    <td style={tdStyle}>{i.waiter}</td>
                    <td style={tdStyle}>{fmtClock(i.reportedAt)}</td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
                        color: '#FFF', background: statusColor[i.status],
                      }}>{statusLabel(i.status)}</span>
                    </td>
                    <td style={tdStyle}>
                      {i.status === 'open' && (
                        <button style={btn('#16A34A')} onClick={() => resolveIncident(i.id)}>
                          <i className="bi bi-check-lg"></i> {t('resolve')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}