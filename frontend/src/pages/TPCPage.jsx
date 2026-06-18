import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import { COLORS, topN } from '../utils/chartHelpers';

export default function TPCPage() {
  const { apiData } = useData();
  const [tpcSearch, setTpcSearch] = useState('');
  const [sortMode, setSortMode]   = useState('total');
  const [drillCity, setDrillCity] = useState(null);

  if (!apiData) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const tpcDist = an.tpc_dist || {};
  const tpcHold = an.tpc_hold_dist || {};

  // KPI strip
  const totalCities = Object.keys(tpcDist).length;
  const totalCases  = Object.values(tpcDist).reduce((a, b) => a + b, 0);
  const totalHold   = Object.values(tpcHold).reduce((s, d) => s + (d.any_hold || 0), 0);
  const holdPct     = totalCases ? (totalHold / totalCases * 100).toFixed(1) : '0';

  // Doughnut chart
  const top10 = topN(tpcDist, 10);
  const donutData = {
    labels: top10.map(([l]) => l),
    datasets: [{ data: top10.map(([, v]) => v), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  // Hold bar chart
  const holdEntries = Object.entries(tpcHold)
    .filter(([, d]) => d.any_hold > 0)
    .sort((a, b) => b[1].any_hold - a[1].any_hold)
    .slice(0, 10);
  const holdBarData = {
    labels: holdEntries.map(([l]) => l),
    datasets: [{
      label: 'Hold Cases',
      data: holdEntries.map(([, d]) => d.any_hold),
      backgroundColor: 'rgba(217,119,6,0.75)',
      borderRadius: 4,
    }],
  };

  // Stacked comparison
  const stackedCities = Object.keys(tpcDist).sort((a, b) => (tpcDist[b] || 0) - (tpcDist[a] || 0)).slice(0, 12);
  const stackedData = {
    labels: stackedCities,
    datasets: [
      { label: 'Total', data: stackedCities.map(c => tpcDist[c] || 0), backgroundColor: 'rgba(30,95,168,0.75)', borderRadius: 4 },
      { label: 'Hold',  data: stackedCities.map(c => tpcHold[c]?.any_hold || 0), backgroundColor: 'rgba(217,119,6,0.75)', borderRadius: 4 },
      { label: 'Cleared', data: stackedCities.map(c => tpcHold[c]?.cleared || 0), backgroundColor: 'rgba(22,163,74,0.75)', borderRadius: 4 },
    ],
  };
  const stackOpts = {
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { font: { size: 9 } } },
      y: { stacked: true, grid: { color: '#E2E5EE' } },
    },
    plugins: { legend: { position: 'bottom' } },
  };
  const barOpts = { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } } };

  // Table data sorted and filtered
  const tableData = useMemo(() => {
    let entries = Object.entries(tpcHold);
    const q = tpcSearch.toLowerCase();
    if (q) entries = entries.filter(([city]) => city.toLowerCase().includes(q));
    entries.sort((a, b) => {
      if (sortMode === 'hold') return (b[1].any_hold || 0) - (a[1].any_hold || 0);
      if (sortMode === 'hold_pct') {
        const pa = a[1].total ? a[1].any_hold / a[1].total : 0;
        const pb = b[1].total ? b[1].any_hold / b[1].total : 0;
        return pb - pa;
      }
      return (b[1].total || 0) - (a[1].total || 0);
    });
    return entries;
  }, [tpcHold, tpcSearch, sortMode]);

  const maxTotal = Math.max(...tableData.map(([, d]) => d.total || 0), 1);

  return (
    <div className="page active" id="pg-tpc">
      <div className="sec-hd">
        <div>
          <div className="sec-title">TPC City Share &amp; Hold Analysis</div>
          <div className="sec-sub">City-wise case distribution · Click a city row to see hold breakdown</div>
        </div>
        <span className="chip chip-red">{totalCities} cities · {totalCases} cases</span>
      </div>

      {/* KPI strip */}
      <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
        {[
          { label: 'Total Cities', val: totalCities, icon: 'fa-city',   color: 'var(--blue)',  bg: 'var(--blue-l)' },
          { label: 'Total Cases',  val: totalCases,  icon: 'fa-folder', color: 'var(--teal)',  bg: 'var(--teal-l)' },
          { label: 'Hold Cases',   val: totalHold,   icon: 'fa-pause',  color: 'var(--amber)', bg: 'var(--amber-l)' },
          { label: 'Hold Rate',    val: holdPct + '%', icon: 'fa-percent', color: 'var(--red)', bg: 'var(--red-lt)' },
        ].map(k => (
          <div className="kpi" key={k.label} style={{ '--kc': k.color, '--kb': k.bg, '--kt': k.color, cursor: 'default' }}>
            <div className="kpi-top"><div className="kpi-icon" style={{ background: k.bg }}><i className={`fa-solid ${k.icon}`}></i></div></div>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-val">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">City Share – Doughnut</div><span className="chip chip-red">All Cases</span></div>
          <div className="card-body"><ChartWidget type="doughnut" data={donutData} options={{ cutout: '55%', plugins: { legend: { position: 'bottom' } } }} height={280} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Hold Cases by City</div><span className="chip chip-amber">Any Hold</span></div>
          <div className="card-body"><ChartWidget type="bar" data={holdBarData} options={barOpts} height={280} /></div>
        </div>
      </div>

      {/* Stacked */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd"><div className="card-title">City — Total vs Hold vs Cleared</div><span className="chip chip-blue">Stacked Comparison</span></div>
        <div className="card-body"><ChartWidget type="bar" data={stackedData} options={stackOpts} height={300} /></div>
      </div>

      {/* Rankings table */}
      <div className="card">
        <div className="card-hd">
          <div>
            <div className="card-title">City Rankings with Hold Detail</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Click any row to expand hold breakdown</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="search-inp" placeholder="Search city…" value={tpcSearch} onChange={e => setTpcSearch(e.target.value)} />
            <select className="fb-sel" value={sortMode} onChange={e => setSortMode(e.target.value)} style={{ minWidth: 130 }}>
              <option value="total">Sort: Total</option>
              <option value="hold">Sort: Hold Count</option>
              <option value="hold_pct">Sort: Hold %</option>
            </select>
          </div>
        </div>
        <div className="tbl-scroll">
          <table className="tpc-tbl">
            <thead><tr>
              <th style={{ width: 52 }}>#</th>
              <th>City / TPC</th>
              <th style={{ width: 90 }}>Total</th>
              <th style={{ width: 90 }}>Cleared</th>
              <th style={{ width: 90 }}>Any Hold</th>
              <th style={{ width: 80 }}>1st Hold</th>
              <th style={{ width: 80 }}>2nd Hold</th>
              <th style={{ width: 90 }}>Hold %</th>
              <th style={{ width: 180 }}>Hold Ratio Bar</th>
            </tr></thead>
            <tbody>
              {tableData.map(([city, d], i) => {
                const holdPctVal = d.total ? (d.any_hold / d.total * 100).toFixed(1) : '0.0';
                const rkClass = i === 0 ? 'rk1' : i === 1 ? 'rk2' : i === 2 ? 'rk3' : 'rko';
                return (
                  <tr key={city} onClick={() => setDrillCity(drillCity === city ? null : city)} style={{ cursor: 'pointer', background: drillCity === city ? 'var(--bg-deep)' : 'transparent' }}>
                    <td><div className={`tpc-rank ${rkClass}`}>{i + 1}</div></td>
                    <td><strong>{city}</strong></td>
                    <td>{d.total}</td>
                    <td>{d.cleared || 0}</td>
                    <td style={{ fontWeight: 700, color: 'var(--amber-d)' }}>{d.any_hold || 0}</td>
                    <td>{d.hold1 || 0}</td>
                    <td>{d.hold2 || 0}</td>
                    <td style={{ fontWeight: 600 }}>{holdPctVal}%</td>
                    <td>
                      <div className="tpc-bar">
                        <div className="tpc-fill" style={{ width: `${holdPctVal}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* City Drill Panel */}
      {drillCity && tpcHold[drillCity] && (
        <div className="card" style={{ marginTop: '1.5rem', border: '2px solid var(--blue-l)' }} ref={(el) => { if (el) { setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'end' }), 100); } }}>
          <div className="card-hd">
            <div className="card-title">📍 {drillCity} - Case Breakdown</div>
            <button className="btn-sm btn-cls" onClick={() => setDrillCity(null)}>✕ Close</button>
          </div>
          <div className="card-body" style={{ padding: '1.25rem' }}>
             <div className="city-grid">
               {[
                 { icon: 'fa-clipboard-list', label: 'Total Cases', val: tpcHold[drillCity].total,     color: 'var(--red)', bg: 'var(--red-lt)' },
                 { icon: 'fa-circle-check',   label: 'Cleared',   val: tpcHold[drillCity].cleared || 0, color: 'var(--green-d)', bg: 'var(--green-l)' },
                 { icon: 'fa-circle-pause',   label: 'Any Hold',  val: tpcHold[drillCity].any_hold || 0, color: 'var(--amber-d)', bg: 'var(--amber-l)' },
                 { icon: 'fa-file-lines',     label: '1st Hold',  val: tpcHold[drillCity].hold1 || 0,   color: 'var(--amber-d)', bg: 'var(--amber-l)' },
                 { icon: 'fa-building-columns',label: '2nd Hold',  val: tpcHold[drillCity].hold2 || 0,   color: 'var(--red)', bg: 'var(--red-lt)' },
                 { icon: 'fa-bullseye',       label: 'HIT',       val: tpcHold[drillCity].hit || 0,     color: 'var(--red)', bg: 'var(--red-lt)' },
                 { icon: 'fa-lock',           label: 'Closed',    val: tpcHold[drillCity].closed || 0,  color: 'var(--blue-d)', bg: 'var(--blue-l)' },
                 { icon: 'fa-copy',           label: 'Duplicate', val: tpcHold[drillCity].duplicate || 0, color: 'var(--purple-d)', bg: 'var(--purple-l)' },
               ].map(item => (
                 <div key={item.label} className="city-card">
                   <div className="cc-icon" style={{ background: item.bg, color: item.color }}><i className={`fa-solid ${item.icon}`}></i></div>
                   <div className="cc-label">{item.label}</div>
                   <div className="cc-val" style={{ color: item.color }}>{item.val}</div>
                 </div>
               ))}
             </div>
          </div>
        </div>
      )}
    </div>
  );
}
