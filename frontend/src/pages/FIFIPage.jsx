import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import DataTable from '../components/DataTable';
import { COLORS, topN } from '../utils/chartHelpers';

export default function FIFIPage() {
  const { apiData, getFilteredDatasets } = useData();
  const [tatIdx, setTatIdx] = useState(-1);
  const [monIdx, setMonIdx] = useState(-1);
  
  const fd = useMemo(() => getFilteredDatasets(), [getFilteredDatasets]);
  if (!apiData || !fd) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const fa = an.fifi_analytics || {};
  if (!fa || !fa.total) return <div className="empty-state">No FIFI data found</div>;

  const fifiRows = fd.fifi || [];

  // KPI cards
  const kpis = [
    { icon: 'fa-handshake',              label: 'Total FIFI',       val: fa.total,                             color: 'var(--navy)',   bg: 'var(--navy-l)' },
    { icon: 'fa-circle-check',           label: 'Resolved by FIFI', val: fa.type_dist?.['Resolved by FIFI'] || 0, color: 'var(--green-d)', bg: 'var(--green-l)' },
    { icon: 'fa-clipboard-list',         label: 'Arranged by FIFI', val: fa.type_dist?.['Arranged by FIFI'] || 0, color: 'var(--blue-d)', bg: 'var(--blue-l)' },
    { icon: 'fa-stopwatch',              label: 'Avg TAT',          val: fa.avg_tat + ' min',                  color: 'var(--amber-d)', bg: 'var(--amber-l)' },
    { icon: 'fa-bolt',                   label: '≤ 30 min',         val: fa.tat_buckets?.['<=30 min'] || 0,    color: 'var(--teal-d)', bg: 'var(--teal-l)' },
    { icon: 'fa-triangle-exclamation',   label: '> 60 min',         val: fa.tat_buckets?.['>60 min'] || 0,     color: 'var(--red)',    bg: 'var(--red-lt)' },
  ];

  // Helper for pie sum
  const getPieSumData = (rawVals, selectedIdx, baseColors) => {
    if (selectedIdx === -1) return { data: rawVals, bg: baseColors };
    let sum = 0;
    const cumVals = rawVals.map((v, i) => { if (i <= selectedIdx) { sum += v; return sum; } return null; });
    const cumBg = baseColors.map((c, i) => i <= selectedIdx ? c : 'rgba(180,180,180,0.2)');
    return { data: cumVals, bg: cumBg };
  };

  const mkOpts = (selectedIdx, setIdx, isHorizontal = false) => ({
    indexAxis: isHorizontal ? 'y' : 'x',
    plugins: {
      legend: { display: false },
      datalabels: { formatter: (val) => (!val) ? '' : (selectedIdx !== -1 ? 'Σ' + val : val) }
    },
    scales: isHorizontal 
      ? { x: { grid: { color: '#E2E5EE' } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } }
      : { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } },
    onClick: (evt, elements) => {
      if (!elements.length) { setIdx(-1); return; }
      const idx = elements[0].index;
      setIdx(selectedIdx === idx ? -1 : idx);
    }
  });

  // Monthly chart (Stacked usually, but let's just use raw for simplicity)
  const monthly = fa.monthly || [];
  const monthlyData = {
    labels: monthly.map(m => m.ts),
    datasets: [
      { label: 'Resolved', data: monthly.map(m => m.resolved), backgroundColor: 'rgba(0,58,143,0.8)', borderRadius: 4 },
      { label: 'Arranged', data: monthly.map(m => m.arranged), backgroundColor: 'rgba(30,95,168,0.6)', borderRadius: 4 },
    ],
  };

  // Type doughnut
  const typeDist = fa.type_dist || {};
  const typeData = {
    labels: Object.keys(typeDist),
    datasets: [{ data: Object.values(typeDist), backgroundColor: ['#003A8F', '#1E5FA8'], borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  // TAT chart
  const tatBkts = fa.tat_buckets || {};
  const tatKeys = Object.keys(tatBkts);
  const tatRaw = Object.values(tatBkts);
  const tatRes = getPieSumData(tatRaw, tatIdx, ['rgba(22,163,74,0.8)', 'rgba(217,119,6,0.8)', 'rgba(200,16,46,0.8)']);
  const tatData = {
    labels: tatKeys,
    datasets: [{ label: tatIdx !== -1 ? 'Cumulative' : 'Cases', data: tatRes.data, backgroundColor: tatRes.bg, borderRadius: 5, borderSkipped: false }],
  };

  // City chart
  const cityDist = fa.city_dist || {};
  const citiesTop = Object.entries(cityDist).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const cityData = {
    labels: citiesTop.map(([l]) => l),
    datasets: [{ data: citiesTop.map(([, v]) => v), backgroundColor: 'rgba(13,148,136,0.8)', borderRadius: 4, borderSkipped: false }],
  };

  // Hold1 horizontal bar
  const h1Dist = fa.hold1_dist || {};
  const h1Top = Object.entries(h1Dist).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const h1Data = {
    labels: h1Top.map(([l]) => l),
    datasets: [{ data: h1Top.map(([, v]) => v), backgroundColor: 'rgba(0,58,143,0.75)', borderRadius: 4, borderSkipped: false }],
  };

  // Employee bars
  const empDist = fa.emp_dist || {};
  const empTop = topN(empDist, 10);
  const empMax = Math.max(...empTop.map(([, v]) => v), 1);

  // Hold1 bars
  const h1BarsTop = topN(h1Dist, 10);
  const h1Max = Math.max(...h1BarsTop.map(([, v]) => v), 1);

  const barOpts = { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } } };
  const hBarOpts = { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#E2E5EE' } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } } };

  return (
    <div className="page active" id="pg-fifi">
      <div className="sec-hd">
        <div>
          <div className="sec-title">FIFI Analysis</div>
          <div className="sec-sub">Resolved &amp; Arranged by FIFI — TAT &amp; Hold Reason Breakdown</div>
        </div>
        <span className="chip chip-navy">{fa.total} FIFI cases</span>
      </div>

      {/* KPIs */}
      <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
        {kpis.map(k => (
          <div className="kpi" key={k.label} style={{ '--kc': k.color, '--kb': k.bg, '--kt': k.color, cursor: 'default' }}>
            <div className="kpi-top"><div className="kpi-icon" style={{ background: k.bg }}><i className={`fa-solid ${k.icon}`}></i></div></div>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-val">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Monthly FIFI Volume</div><span className="chip chip-navy">Trend</span></div>
          <div className="card-body"><ChartWidget type="bar" data={monthlyData} options={mkOpts(monIdx, setMonIdx, false)} height={240} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Resolution Type Share</div><span className="chip chip-blue">Doughnut</span></div>
          <div className="card-body"><ChartWidget type="doughnut" data={typeData} options={{ cutout: '55%', plugins: { legend: { position: 'bottom' }, datalabels: { display: false } } }} height={240} /></div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">TAT Distribution</div><span className="chip chip-amber">Employee TAT</span></div>
          <div className="card-body"><ChartWidget type="bar" data={tatData} options={mkOpts(tatIdx, setTatIdx, false)} height={240} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Top Cities</div><span className="chip chip-teal">FIFI Cases</span></div>
          <div className="card-body"><ChartWidget type="bar" data={cityData} options={{ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#E2E5EE' } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } } }} height={240} /></div>
        </div>
      </div>

      {/* Hold1 reason chart */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd"><div className="card-title">1st Hold Reason Distribution</div><span className="chip chip-red">Why FIFI was needed</span></div>
        <div className="card-body"><ChartWidget type="bar" data={h1Data} options={{ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#E2E5EE' } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } } }} height={300} /></div>
      </div>

      {/* Employee + Hold bars */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Top Employees — FIFI Cases</div></div>
          <div className="card-body">
            {empTop.map(([label, val]) => (
              <div className="dbar-row" key={label}>
                <span className="dbar-lbl">{label}</span>
                <div className="dbar-track">
                  <div className="dbar-fill" style={{ width: `${(val / empMax * 100).toFixed(1)}%` }}>
                    <span className="dbar-cnt">{val}</span>
                  </div>
                </div>
                <span className="dbar-pct">{fa.total ? (val / fa.total * 100).toFixed(1) : 0}%</span>
              </div>
            ))}
            {empTop.length === 0 && <div className="empty-state">No employee data</div>}
          </div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Hold Reason Bars</div></div>
          <div className="card-body">
            {h1BarsTop.map(([label, val]) => (
              <div className="dbar-row" key={label}>
                <span className="dbar-lbl" title={label}>{label.length > 28 ? label.slice(0, 28) + '…' : label}</span>
                <div className="dbar-track">
                  <div className="dbar-fill blue" style={{ width: `${(val / h1Max * 100).toFixed(1)}%` }}>
                    <span className="dbar-cnt">{val}</span>
                  </div>
                </div>
                <span className="dbar-pct">{fa.total ? (val / fa.total * 100).toFixed(1) : 0}%</span>
              </div>
            ))}
            {h1BarsTop.length === 0 && <div className="empty-state">No hold reason data</div>}
          </div>
        </div>
      </div>

      {/* Detail Table */}
      <DataTable rows={fifiRows} columns={apiData.columns || []} title="FIFI Cases Detail" subtitle={`${fifiRows.length} FIFI records`} />
    </div>
  );
}
