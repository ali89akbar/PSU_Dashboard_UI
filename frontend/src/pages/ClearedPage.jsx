import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import DataTable from '../components/DataTable';
import { COLORS, topN } from '../utils/chartHelpers';

const FILTER_LABELS = {
  all:      'All Cleared',
  cl_issued:'CL Issued Directly',
  fifi:     'Resolved by FIFI',
  cl_cg:    'CL After CG',
  cl_tpc:   'CL After TPC',
  cl_tpc_cg:'CL After TPC/CG',
};

const TAT_LABELS = ['0-15 min','16-30 min','31-45 min','46-60 min','61-90 min','91-120 min','>120 min'];

export default function ClearedPage() {
  const { apiData, getFilteredDatasets } = useData();
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tatIdx, setTatIdx] = useState(-1);

  const fd = useMemo(() => getFilteredDatasets(), [getFilteredDatasets]);
  if (!apiData || !fd) return <div className="empty-state">No data loaded.</div>;

  const allCleared = fd.cleared || [];
  const tableRows  = activeFilter === 'all' ? allCleared : (fd[activeFilter] || []);
  const filtered   = search
    ? tableRows.filter(r => (apiData.columns || []).some(c => String(r[c] ?? '').toLowerCase().includes(search.toLowerCase())))
    : tableRows;

  // PSU Remarks donut
  const psuDist = apiData.analytics?.psu_cleared_dist || {};
  const donutData = {
    labels: Object.keys(psuDist),
    datasets: [{ data: Object.values(psuDist), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  // Top PSU remarks bars
  const psuTop = topN(psuDist, 8);
  const psuMax = Math.max(...psuTop.map(([,v]) => v), 1);

  // TAT distribution for filtered rows dynamically
  const rawVals = new Array(TAT_LABELS.length).fill(0);
  tableRows.forEach(r => {
    let raw = r[apiData?.tat_col] || r['TAT'] || r['tat'] || r['_tat_raw'] || '';
    if (raw !== null && raw !== undefined && raw !== '') {
      let m = null;
      if (typeof raw === 'number') m = raw;
      else {
        const s = String(raw).trim();
        if (s && s.toLowerCase() !== 'nan') {
          if (s.indexOf(':') > -1) {
            const p = s.split(':');
            m = (parseInt(p[0]||0) * 60) + parseInt(p[1]||0);
          } else {
            const n = parseFloat(s);
            if (!isNaN(n)) m = n;
          }
        }
      }
      if (m !== null) {
        if (m <= 15) rawVals[0]++;
        else if (m <= 30) rawVals[1]++;
        else if (m <= 45) rawVals[2]++;
        else if (m <= 60) rawVals[3]++;
        else if (m <= 90) rawVals[4]++;
        else if (m <= 120) rawVals[5]++;
        else rawVals[6]++;
      }
    }
  });
  
  let tatDataset = rawVals;
  let bgColors = COLORS.slice(0, 7);
  let chartLabel = 'Cases';
  if (tatIdx !== -1) {
    let sum = 0;
    tatDataset = rawVals.map((v, i) => {
      if (i <= tatIdx) { sum += v; return sum; }
      return null;
    });
    bgColors = rawVals.map((_, i) => i <= tatIdx ? COLORS[i] : 'rgba(180,180,180,0.2)');
    chartLabel = `Cumulative (up to ${TAT_LABELS[tatIdx]})`;
  }

  const tatData = {
    labels: TAT_LABELS,
    datasets: [{ label: chartLabel, data: tatDataset, backgroundColor: bgColors, borderRadius: 5, borderSkipped: false }],
  };
  
  const tatOpts = { 
    plugins: { 
      legend: { display: tatIdx !== -1 },
      datalabels: { formatter: (val) => (!val) ? '' : (tatIdx !== -1 ? 'Σ' + val : val) }
    }, 
    scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } },
    onClick: (evt, elements) => {
      if (!elements.length) { setTatIdx(-1); return; }
      const idx = elements[0].index;
      setTatIdx(tatIdx === idx ? -1 : idx);
    }
  };

  return (
    <div className="page active" id="pg-cleared">
      <div className="sec-hd">
        <div>
          <div className="sec-title">Cleared Cases Analysis</div>
          <div className="sec-sub">Breakdown of cleared cases by PSU Remarks · hold type · TAT</div>
        </div>
        <span className="chip chip-green">{allCleared.length} Cleared Cases</span>
      </div>

      {/* PSU donut + bars */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">PSU Remarks Distribution</div><span className="chip chip-green">Doughnut</span></div>
          <div className="card-body"><ChartWidget type="doughnut" data={donutData} options={{ cutout: '55%', plugins: { legend: { position: 'bottom' } } }} height={280} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Top PSU Remarks (Cleared)</div></div>
          <div className="card-body">
            {psuTop.map(([label, val]) => (
              <div className="dbar-row" key={label}>
                <span className="dbar-lbl" title={label}>{label.length > 22 ? label.slice(0,22)+'…' : label}</span>
                <div className="dbar-track">
                  <div className="dbar-fill" style={{ width: `${(val/psuMax*100).toFixed(1)}%` }}>
                    <span className="dbar-cnt">{val}</span>
                  </div>
                </div>
                <span className="dbar-pct">{allCleared.length ? (val/allCleared.length*100).toFixed(1) : 0}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TAT chart */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd">
          <div>
            <div className="card-title">Cleared Cases — TAT Distribution</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Employee processing time in minutes</div>
          </div>
          <span className="chip chip-amber">Minutes · filtered by hold type</span>
        </div>
        <div className="card-body"><ChartWidget type="bar" data={tatData} options={tatOpts} height={240} /></div>
      </div>

      {/* Detail table with filter buttons */}
      <div className="card">
        <div className="card-hd">
          <div>
            <div className="card-title">Cleared Cases Detail</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{filtered.length} records</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input className="search-inp" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ padding: '.75rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {Object.entries(FILTER_LABELS).map(([key, lbl]) => (
            <button
              key={key}
              className={`btn-sm ${activeFilter === key ? 'btn-fa' : 'btn-csv'}`}
              style={{ height: 30, fontSize: 11 }}
              onClick={() => { setActiveFilter(key); setSearch(''); }}
            >
              {lbl} ({(fd[key] || fd.cleared || []).length})
            </button>
          ))}
        </div>
        <DataTable rows={filtered} columns={apiData.columns || []} title="Cleared Cases" showExport={true} />
      </div>
    </div>
  );
}
