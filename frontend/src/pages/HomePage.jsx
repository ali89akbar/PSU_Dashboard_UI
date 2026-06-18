import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import DataTable from '../components/DataTable';
import { COLORS, statusBadge } from '../utils/chartHelpers';
import HomePageDrill from '../components/HomePageDrill';
import { isDisc, isComplianceHold, isTPCHold, isCancelledOrDupCase, mapCity, isAfterFifiCG } from '../utils/filterHelpers';

const CLEARED_VALUES = new Set([
  'CL ISSUED DIRECTLY','CL ISSUED AFTER TPC','CL ISSUED AFTER CG',
  'CL ISSUED AFTER TPC/CG','RESOLVED BY FIFI','CL ISSUED AFTER FIFI/CG',
]);

export default function HomePage() {
  const { apiData, filterFrom, setFilterFrom, filterTo, setFilterTo, filterCity, setFilterCity, getFilteredDatasets } = useData();
  const [detailKey, setDetailKey] = useState(null);
  const [activeQD, setActiveQD] = useState('');
  const [activeClTable, setActiveClTable] = useState(null);

  const fd = useMemo(() => getFilteredDatasets(), [getFilteredDatasets]);
  const counts = fd ? {
    total:   fd.total?.length ?? 0,
    cl_issued: fd.cl_issued?.length ?? 0,
    fifi:    fd.fifi?.length ?? 0,
    cl_cg:   fd.cl_cg?.length ?? 0,
    fifi_cg: (fd.total || []).filter(r => isAfterFifiCG(r)).length ?? 0,
    cl_tpc:  fd.cl_tpc?.length ?? 0,
    cl_tpc_cg: fd.cl_tpc_cg?.length ?? 0,
    cleared: (fd.cl_issued?.length ?? 0) + (fd.fifi?.length ?? 0) + (fd.cl_cg?.length ?? 0) + (fd.cl_tpc?.length ?? 0) + (fd.cl_tpc_cg?.length ?? 0) + ((fd.total || []).filter(r => isAfterFifiCG(r)).length),
    hold:    (fd.total || []).filter(r => isDisc(r) && (isComplianceHold(r) || isTPCHold(r))).length,
    closed:  (fd.total || []).filter(r => isDisc(r) && isCancelledOrDupCase(r)).length,
  } : {};

  const cities = useMemo(() => {
    if (!apiData || !apiData.tpc_col) return [];
    const col = apiData.tpc_col;
    const s = new Set();
    apiData.datasets.total.forEach(r => {
      if (r[col]) s.add(mapCity(r[col]));
    });
    return Array.from(s).sort();
  }, [apiData]);

  const setQD = (key) => {
    const now = new Date();
    const fmt = d => d.toISOString().slice(0, 10);
    let from = '', to = fmt(now);
    if (key === 'today') { from = fmt(now); }
    else if (key === 'yesterday') {
      const y = new Date(now); y.setDate(y.getDate() - 1);
      from = fmt(y); to = fmt(y);
    } else if (key === 'week') {
      const w = new Date(now); w.setDate(w.getDate() - 6);
      from = fmt(w);
    } else if (key === 'month') {
      from = fmt(new Date(now.getFullYear(), now.getMonth(), 1));
    }
    setFilterFrom(from); setFilterTo(to); setActiveQD(key);
  };

  const resetFilters = () => { setFilterFrom(''); setFilterTo(''); setFilterCity(''); setActiveQD(''); };

  // Chart data
  const statusDist = fd?.status_dist || {};
  const distChartData = {
    labels: Object.keys(statusDist),
    datasets: [{
      data: Object.values(statusDist),
      backgroundColor: [
        'rgba(22,163,74,0.75)', 'rgba(217,119,6,0.75)',
        'rgba(30,95,168,0.75)', 'rgba(124,58,237,0.75)', 'rgba(100,116,139,0.75)'
      ],
      borderWidth: 2, borderColor: '#fff', hoverOffset: 6,
    }],
  };
  const distOptions = { cutout: '55%', plugins: { legend: { position: 'bottom' } } };

  const monthly = apiData?.analytics?.monthly_sorted || [];
  const monthlyChartData = {
    labels: monthly.map(m => m.ts || m.key),
    datasets: [
      { label: 'Total', data: monthly.map(m => m.total), borderColor: '#1E5FA8', backgroundColor: 'rgba(30,95,168,0.15)', tension: 0.4, fill: true },
      { label: 'Cleared', data: monthly.map(m => m.cleared), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,0.15)', tension: 0.4, fill: true },
      { label: 'Hold',    data: monthly.map(m => m.hold),    borderColor: '#D97706', backgroundColor: 'rgba(217,119,6,0.1)', tension: 0.4 },
    ],
  };
  const lineOptions = { scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } } };

  // Progress bars
  const total = counts.total || 1;
  const progressItems = [
    { label: 'Cleared',  val: counts.cleared || 0, color: 'var(--green)' },
    { label: 'Hold',     val: counts.hold || 0,    color: 'var(--amber)' },
    { label: 'Closed',   val: counts.closed || 0,  color: 'var(--purple)' },
  ];

  const detailRows   = fd && detailKey ? fd[detailKey] || [] : [];
  const detailCols   = apiData?.columns || [];

  const kpiCards = [
    { key: 'total',   label: 'Total Received',                    val: counts.total,     icon: 'fa-book',        color: 'var(--red)',      bg: 'var(--red-lt)',  kt: 'var(--red)' },
    { key: 'cleared', label: 'Total Cleared',                     val: counts.cleared,   icon: 'fa-circle-check',color: 'var(--green)',    bg: 'var(--green-l)', kt: 'var(--green-d)' },
    { key: 'hold',    label: 'Reverted to TPC/Referred to Compliance', val: counts.hold, icon: 'fa-pause',       color: 'var(--amber)',    bg: 'var(--amber-l)', kt: 'var(--amber-d)' },
    { key: 'closed',  label: 'Case Closed due to Time barred / Duplicate', val: counts.closed, icon: 'fa-ban', color: 'var(--purple)',   bg: 'var(--purple-l)',kt: 'var(--purple-d)' },
  ];

  const clearanceCards = [
    { key: 'cl_issued', label: 'No Anomalies Found',                    val: counts.cl_issued,  icon: 'fa-file',              color: 'var(--teal)',   bg: 'var(--teal-l)',   kt: 'var(--teal-d)' },
    { key: 'fifi',      label: 'Resolved by FIFI',                      val: counts.fifi,       icon: 'fa-building',          color: 'var(--navy)',   bg: 'var(--navy-l)',   kt: 'var(--navy)' },
    { key: 'cl_cg',     label: 'CL Issued After Compliance Response',   val: counts.cl_cg,      icon: 'fa-building-columns',  color: 'var(--blue)',   bg: 'var(--blue-l)',   kt: 'var(--blue-d)' },
    { key: 'fifi_cg', label: 'CL Issued After FIFI/Compliance Group', val: counts.fifi_cg, icon: 'fa-link', color: 'var(--blue)', bg: 'var(--blue-l)', kt: 'var(--blue-d)' },
    { key: 'cl_tpc',    label: 'CL Issued After TPC Response',          val: counts.cl_tpc,     icon: 'fa-forward',           color: 'var(--amber)',  bg: 'var(--amber-l)',  kt: 'var(--amber-d)' },
    { key: 'cl_tpc_cg', label: 'CL Issued After TPC/Compliance Group', val: counts.cl_tpc_cg,  icon: 'fa-angles-right',      color: 'var(--purple)', bg: 'var(--purple-l)', kt: 'var(--purple-d)' },
  ];

  const getTatMinutes = (r) => {
    const raw = r[apiData?.tat_col] || r['TAT'] || r['tat'] || r['_tat_raw'] || '';
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') return raw;
    const s = String(raw).trim();
    if (!s || s.toLowerCase() === 'nan') return null;
    if (s.indexOf(':') > -1) {
      const p = s.split(':');
      return (parseInt(p[0]||0) * 60) + parseInt(p[1]||0);
    }
    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  };

  const renderClIssuedTAT = () => {
    const src = fd.cl_issued || [];
    const t15 = src.filter(r => getTatMinutes(r) <= 15);
    const t30 = src.filter(r => { const t = getTatMinutes(r); return t > 15 && t <= 30; });
    const t60 = src.filter(r => { const t = getTatMinutes(r); return t > 30 && t <= 60; });
    const t60p = src.filter(r => getTatMinutes(r) > 60);

    const getPct = (n) => src.length ? (n / src.length * 100).toFixed(1) + '%' : '-';

    return (
      <div className="card" style={{ marginTop: '1.5rem', border: '2px solid var(--teal-l)' }} ref={el => el && setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)}>
        <div className="card-hd">
          <div><div className="card-title">CL Issued - TAT Breakdown</div><div className="sec-sub">{src.length} No Anomalies Found cases</div></div>
          <button className="btn-sm btn-cls" onClick={() => { setDetailKey(null); setActiveClTable(null); }}>✕ Close</button>
        </div>
        <div className="card-body">
          <div className="kpi-grid">
            <div className="kpi" style={{ '--kc': 'var(--green)', '--kb': 'var(--green-l)', '--kt': 'var(--green-d)', cursor: 'pointer' }} onClick={() => setActiveClTable({ title: 'Cases Cleared <= 15 min', rows: t15 })}>
              <div className="kpi-top"><div className="kpi-icon"><i className="fa-solid fa-bolt"></i></div><span className="kpi-delta" style={{ color: 'var(--green)' }}>{getPct(t15.length)}</span></div>
              <div className="kpi-label">&lt;= 15 min</div><div className="kpi-val">{t15.length}</div>
            </div>
            <div className="kpi" style={{ '--kc': 'var(--blue)', '--kb': 'var(--blue-l)', '--kt': 'var(--blue-d)', cursor: 'pointer' }} onClick={() => setActiveClTable({ title: 'Cases Cleared 15 - 30 min', rows: t30 })}>
              <div className="kpi-top"><div className="kpi-icon"><i className="fa-solid fa-clock"></i></div><span className="kpi-delta" style={{ color: 'var(--blue)' }}>{getPct(t30.length)}</span></div>
              <div className="kpi-label">15 - 30 min</div><div className="kpi-val">{t30.length}</div>
            </div>
            <div className="kpi" style={{ '--kc': 'var(--amber)', '--kb': 'var(--amber-l)', '--kt': 'var(--amber-d)', cursor: 'pointer' }} onClick={() => setActiveClTable({ title: 'Cases Cleared 30 - 60 min', rows: t60 })}>
              <div className="kpi-top"><div className="kpi-icon"><i className="fa-solid fa-hourglass-half"></i></div><span className="kpi-delta" style={{ color: 'var(--amber)' }}>{getPct(t60.length)}</span></div>
              <div className="kpi-label">30 - 60 min</div><div className="kpi-val">{t60.length}</div>
            </div>
            <div className="kpi" style={{ '--kc': 'var(--red)', '--kb': 'var(--red-lt)', '--kt': 'var(--red)', cursor: 'pointer' }} onClick={() => setActiveClTable({ title: 'Cases Cleared > 60 min', rows: t60p })}>
              <div className="kpi-top"><div className="kpi-icon"><i className="fa-solid fa-triangle-exclamation"></i></div><span className="kpi-delta" style={{ color: 'var(--red)' }}>{getPct(t60p.length)}</span></div>
              <div className="kpi-label">&gt; 60 min</div><div className="kpi-val">{t60p.length}</div>
            </div>
          </div>
          {activeClTable && (
            <div style={{ marginTop: '1.5rem' }}>
              <DataTable rows={activeClTable.rows} columns={apiData.columns || []} title={activeClTable.title} subtitle={`${activeClTable.rows.length} records`} />
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!apiData) return <div className="empty-state">No data loaded. Please upload a file.</div>;

  return (
    <div className="page active" id="pg-home">
      {/* Banner */}
      <div className="home-banner">
        <div className="hb-left">
          <div className="hb-tag">United Bank Limited · PSU Operations</div>
          <div className="hb-title">Payment Screening Dashboard</div>
          <div className="hb-sub">Real-time case processing analytics</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <span className="fb-label"><i className="fas fa-calendar"></i> Date</span>
        <input type="date" className="fb-inp" value={filterFrom} onChange={e => { setFilterFrom(e.target.value); setActiveQD(''); }} />
        <span style={{ fontSize: 12, color: 'var(--text3)' }}>to</span>
        <input type="date" className="fb-inp" value={filterTo} onChange={e => { setFilterTo(e.target.value); setActiveQD(''); }} />
        <div className="qd-wrap">
          {['today','yesterday','week','month'].map(k => (
            <button key={k} className={`btn-qd ${activeQD === k ? 'active' : ''}`} onClick={() => setQD(k)}>
              {k.charAt(0).toUpperCase() + k.slice(1).replace('erday',' Day')}
            </button>
          ))}
        </div>
        <div className="fb-sep" />
        <span className="fb-label"><i className="fa-solid fa-city"></i> City</span>
        <select className="fb-sel" value={filterCity} onChange={e => setFilterCity(e.target.value)}>
          <option value="">— All Cities —</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="fb-sep" />
        <button className="btn-fr" onClick={resetFilters}>✕ Reset</button>
      </div>

      {/* KPI Grid */}
      <div className="sec-hd">
        <div><div className="sec-title">Case Summary</div>
          <div className="sec-sub">Click any card to view records</div></div>
      </div>
      <div className="kpi-grid">
        {kpiCards.map(({ key, label, val, icon, color, bg, kt }) => (
          <div
            key={key}
            className={`kpi ${detailKey === key ? 'active' : ''}`}
            style={{ '--kc': color, '--kb': bg, '--kt': kt, '--kg': `${color}22` }}
            onClick={() => {
              if (key === 'cleared') {
                document.getElementById('clearance-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              } else {
                setDetailKey(detailKey === key ? null : key);
                setActiveClTable(null);
              }
            }}
          >
            <div className="kpi-top">
              <div className="kpi-icon"><i className={`fa-solid ${icon}`}></i></div>
            </div>
            <div className="kpi-label">{label}</div>
            <div className="kpi-val">{val ?? '—'}</div>
          </div>
        ))}
      </div>

      {/* Clearance Breakdown */}
      {(counts.cleared > 0) && (
        <div id="clearance-section">
          <div className="sec-hd">
            <div><div className="sec-title">Clearance Breakdown</div>
              <div className="sec-sub">By PSU Remarks — how each case was cleared</div></div>
          </div>
          <div className="kpi-grid">
            {clearanceCards.map(({ key, label, val, icon, color, bg, kt }) => (
              <div
                key={key}
                className={`kpi ${detailKey === key ? 'active' : ''}`}
                style={{ '--kc': color, '--kb': bg, '--kt': kt, '--kg': `${color}22` }}
                onClick={() => { setDetailKey(detailKey === key ? null : key); setActiveClTable(null); }}
              >
                <div className="kpi-top">
                  <div className="kpi-icon"><i className={`fa-solid ${icon}`}></i></div>
                </div>
                <div className="kpi-label">{label}</div>
                <div className="kpi-val">{val ?? '—'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Case Distribution</div><span className="chip chip-red">Assessment</span></div>
          <div className="card-body">
            <ChartWidget type="doughnut" data={distChartData} options={distOptions} height={200} />
          </div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Processing Rate</div><span className="chip chip-green">Clearance %</span></div>
          <div className="card-body">
            {progressItems.map(({ label, val }) => (
              <div className="prog-row" key={label}>
                <div className="prog-lbl">{label}</div>
                <div className="prog-track"><div className="prog-fill" style={{ width: `${(val / total * 100).toFixed(1)}%`, background: label === 'Cleared' ? 'var(--green)' : label === 'Hold' ? 'var(--amber)' : 'var(--purple)' }} /></div>
                <div className="prog-val">{val} ({(val / total * 100).toFixed(1)}%)</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {monthly.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-hd"><div className="card-title">Monthly Case Trend</div><span className="chip chip-blue">Timeline</span></div>
          <div className="card-body">
            <ChartWidget type="line" data={monthlyChartData} options={lineOptions} height={220} />
          </div>
        </div>
      )}

      {/* Detail Panel */}
      {(detailKey === 'total' || detailKey === 'hold') && (
         <HomePageDrill totalRows={fd.total || []} initialView={detailKey === 'hold' ? 'hold-breakdown' : 'total'} onClose={() => setDetailKey(null)} />
      )}
      
      {detailKey === 'cl_issued' && renderClIssuedTAT()}
      
      {detailKey && detailKey !== 'total' && detailKey !== 'hold' && detailKey !== 'cl_issued' && (
        <div id="detail-panel" className="show" style={{ marginTop: '1.5rem' }} ref={(el) => { if (el && detailKey) { setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100); } }}>
          <DataTable
            rows={detailRows}
            columns={detailCols}
            title={detailKey.replace(/_/g,' ').toUpperCase() + ' Cases'}
            subtitle={`${detailRows.length} records`}
          />
          <div style={{ marginTop: 8, textAlign: 'right' }}>
            <button className="btn-sm btn-cls" onClick={() => setDetailKey(null)}>✕ Close</button>
          </div>
        </div>
      )}

      {detailKey === 'fifi_cg' && (
  <div>
    <DataTable
      rows={(fd.total || []).filter(r => isAfterFifiCG(r))}
      columns={detailCols}
      title="CL Issued After FIFI/CG Cases"
      subtitle={`${counts.fifi_cg} records`}
    />
  </div>
)}
    </div>
  );
}
