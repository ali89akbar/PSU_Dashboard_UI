import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import DataTable from '../components/DataTable';
import { COLORS } from '../utils/chartHelpers';

const TAT_LABELS = ['0-15 min','16-30 min','31-45 min','46-60 min','61-90 min','91-120 min','>120 min'];

export default function AnalyticsPage() {
  const { apiData, getFilteredDatasets } = useData();
  const [primary, setPrimary]   = useState('cleared');
  const [compare, setCompare]   = useState('hold');
  const [showDetail, setShowDetail] = useState(false);
  const [detailKey, setDetailKey]   = useState('cleared');

  const fd = useMemo(() => getFilteredDatasets(), [getFilteredDatasets]);
  if (!apiData || !fd) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const OPTS = [
    { value: 'total',     label: 'All Cases' },
    { value: 'cleared',   label: 'Cleared' },
    { value: 'hold',      label: 'Hold' },
    { value: 'closed',    label: 'Closed' },
    { value: 'cl_issued', label: 'CL Directly' },
    { value: 'fifi',      label: 'FIFI' },
  ];

  const priRows = fd[primary] || [];
  const cmpRows = compare !== 'none' ? fd[compare] || [] : [];

  // Bar comparison chart
  const cmpBarData = {
    labels: [OPTS.find(o=>o.value===primary)?.label || primary, compare !== 'none' ? OPTS.find(o=>o.value===compare)?.label || compare : ''].filter(Boolean),
    datasets: [{
      label: 'Count',
      data: [priRows.length, compare !== 'none' ? cmpRows.length : null].filter(v => v !== null),
      backgroundColor: ['rgba(22,163,74,0.75)','rgba(217,119,6,0.75)'],
      borderRadius: 6, borderSkipped: false,
    }],
  };
  const cmpBarOpts = { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } } };

  // Doughnut
  const status_dist = fd.status_dist || {};
  const cmpDonutData = {
    labels: Object.keys(status_dist),
    datasets: [{ data: Object.values(status_dist), backgroundColor: COLORS.slice(0,5), borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };
  const donutOpts = { cutout: '55%', plugins: { legend: { position: 'bottom' } } };

  const [tatIdx, setTatIdx] = useState(-1);

  // Type breakdown
  const typeDist = an.type_dist || {};
  const typeData = {
    labels: Object.keys(typeDist),
    datasets: [{ data: Object.values(typeDist), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  // TAT distribution
  const tatBkts = an.tat_buckets || {};
  const rawVals = TAT_LABELS.map(l => tatBkts[l] || 0);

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
    <div className="page active" id="pg-analytics">
      <div className="sec-hd">
        <div><div className="sec-title">Case Analytics &amp; Comparison</div>
          <div className="sec-sub">Compare case categories side by side</div></div>
      </div>

      {/* Comparison bar */}
      <div className="cmp-bar">
        <label>Primary:</label>
        <select className="cmp-sel" value={primary} onChange={e => { setPrimary(e.target.value); setDetailKey(e.target.value); }}>
          {OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <span className="vs-badge">VS</span>
        <label>Compare with:</label>
        <select className="cmp-sel" value={compare} onChange={e => setCompare(e.target.value)}>
          <option value="none">— None —</option>
          {OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button className="btn-cmp" onClick={() => setShowDetail(true)}>View Detail</button>
      </div>

      {/* VS strip */}
      <div className="cmp-strip">
        <div className="cs-side">
          <div className="cs-label">{OPTS.find(o=>o.value===primary)?.label}</div>
          <div className="cs-val" style={{ color: 'rgb(16,215,16)' }}>{priRows.length}</div>
        </div>
        <div className="cs-div">VS</div>
        <div className="cs-side">
          <div className="cs-label">{compare !== 'none' ? OPTS.find(o=>o.value===compare)?.label : '—'}</div>
          <div className="cs-val" style={{ color: 'var(--amber-d)' }}>{compare !== 'none' ? cmpRows.length : '—'}</div>
        </div>
      </div>

      {/* Charts row 1 */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Comparison Bar</div><span className="chip chip-blue">Count</span></div>
          <div className="card-body"><ChartWidget type="bar" data={cmpBarData} options={cmpBarOpts} height={240} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Overall Share</div><span className="chip chip-red">Doughnut</span></div>
          <div className="card-body"><ChartWidget type="doughnut" data={cmpDonutData} options={donutOpts} height={240} /></div>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid-2">
        <div className="card">
          <div className="card-hd"><div className="card-title">TAT Distribution</div><span className="chip chip-amber">Buckets</span></div>
          <div className="card-body"><ChartWidget type="bar" data={tatData} options={tatOpts} height={220} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Case Type Breakdown</div><span className="chip chip-purple">FRESH / REVALIDATION</span></div>
          <div className="card-body"><ChartWidget type="doughnut" data={typeData} options={{ cutout: '55%', plugins: { legend: { position: 'bottom' } } }} height={220} /></div>
        </div>
      </div>

      {/* Detail table */}
      {showDetail && (
        <div style={{ marginTop: '1.5rem' }}>
          <DataTable rows={priRows} columns={apiData.columns || []} title={`${OPTS.find(o=>o.value===primary)?.label} Cases`} subtitle={`${priRows.length} records`} />
          <div style={{ marginTop: 8, textAlign: 'right' }}>
            <button className="btn-sm btn-cls" onClick={() => setShowDetail(false)}>✕ Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
