import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import { COLORS } from '../utils/chartHelpers';

export default function WorkflowPage() {
  const { apiData, getFilteredDatasets } = useData();
  const [selectedIdx, setSelectedIdx] = useState(-1);

  if (!apiData) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const hourDist = an.hour_dist || {};
  
  // We need full records to group by user if an hour is clicked
  const fd = getFilteredDatasets() || {};
  const totalRows = fd.total || [];

  // Build 24-hour data
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00');
  const hourVals = hours.map(h => hourDist[h] || 0);

  // Peak hours
  const maxVal = Math.max(...hourVals, 1);
  const peaks = hours
    .map((h, i) => ({ hour: h, count: hourVals[i] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  // Cumulative calculation for the chart
  let hourlyDataset = hourVals;
  let bgColors = hourVals.map(v => v === maxVal ? 'rgba(0,117,191,0.9)' : 'rgba(0,117,191,0.55)');
  let chartLabel = 'Cases';

  if (selectedIdx !== -1) {
    let sum = 0;
    hourlyDataset = hourVals.map((v, i) => {
      if (i <= selectedIdx) {
        sum += v;
        return sum;
      }
      return null;
    });
    bgColors = hours.map((_, i) => {
      if (i > selectedIdx) return 'rgba(180,180,180,0.2)';
      const hr = parseInt(hours[i]);
      if (hr >= 9 && hr < 17) return 'rgba(200,16,46,0.8)';
      if (hr >= 17 && hr < 21) return 'rgba(217,119,6,0.75)';
      return 'rgba(30,95,168,0.6)';
    });
    chartLabel = `Cumulative cases (up to ${hours[selectedIdx]})`;
  }

  // Hourly bar chart
  const hourlyData = {
    labels: hours,
    datasets: [{
      label: chartLabel,
      data: hourlyDataset,
      backgroundColor: bgColors,
      borderRadius: 4,
      borderSkipped: false,
    }],
  };
  
  const handleChartClick = (evt, elements) => {
    if (!elements.length) {
      setSelectedIdx(-1);
      return;
    }
    const idx = elements[0].index;
    if (selectedIdx === idx) setSelectedIdx(-1);
    else setSelectedIdx(idx);
  };

  const barOpts = {
    plugins: { 
      legend: { display: selectedIdx !== -1 },
      datalabels: {
        formatter: (val) => {
          if (!val) return '';
          return selectedIdx !== -1 ? 'Σ' + val : val;
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 9 }, color: '#9AA0B8', maxRotation: 45 } },
      y: { grid: { color: '#E2E5EE' }, ticks: { font: { size: 11 }, color: '#9AA0B8' } },
    },
    onClick: handleChartClick,
  };

  // Time-of-day pie
  const morning = hours.slice(6, 12).reduce((s, h) => s + (hourDist[h] || 0), 0);
  const afternoon = hours.slice(12, 18).reduce((s, h) => s + (hourDist[h] || 0), 0);
  const evening = hours.slice(18, 24).reduce((s, h) => s + (hourDist[h] || 0), 0);
  const night = hours.slice(0, 6).reduce((s, h) => s + (hourDist[h] || 0), 0);
  const todData = {
    labels: ['Morning (6-12)', 'Afternoon (12-18)', 'Evening (18-24)', 'Night (0-6)'],
    datasets: [{
      data: [morning, afternoon, evening, night],
      backgroundColor: ['rgba(22,163,74,0.75)', 'rgba(30,95,168,0.75)', 'rgba(217,119,6,0.75)', 'rgba(124,58,237,0.75)'],
      borderWidth: 2, borderColor: '#fff', hoverOffset: 6,
    }],
  };

  // Shift summary
  const totalCases = hourVals.reduce((a, b) => a + b, 0) || 1;
  const shifts = [
    { label: 'Morning Shift (06:00–12:00)', count: morning, color: 'var(--green)' },
    { label: 'Afternoon Shift (12:00–18:00)', count: afternoon, color: 'var(--blue)' },
    { label: 'Evening Shift (18:00–00:00)', count: evening, color: 'var(--amber)' },
    { label: 'Night Shift (00:00–06:00)', count: night, color: 'var(--purple)' },
  ];
  
  // Resource Panel (Active Users) logic
  let activeUsers = [];
  if (selectedIdx !== -1) {
    const selHour = hours[selectedIdx];
    const prefix = selHour.split(':')[0] + ':'; // '09:'
    const hrRows = totalRows.filter(r => {
      const ts = r['CASE ASSIGN DATE AND TIME'] || '';
      // Ex: 2024-05-15 09:42:11 or 09:42
      return ts.includes(' ' + prefix) || ts.startsWith(prefix); 
    });
    const userMap = {};
    hrRows.forEach(r => {
      let emp = r['CASE ASSIGNED TO'] || 'Unknown';
      if (emp === '0' || emp.trim() === '') emp = 'Unknown';
      userMap[emp] = (userMap[emp] || 0) + 1;
    });
    activeUsers = Object.entries(userMap).sort((a,b) => b[1] - a[1]);
  }

  return (
    <div className="page active" id="pg-workflow">
      <div className="sec-hd">
        <div>
          <div className="sec-title">Workflow Time Analysis</div>
          <div className="sec-sub">Case assignment distribution across 24 hours · Click a bar to see cumulative pie sum and active users</div>
        </div>
      </div>

      {/* Peak hours */}
      <div className="wf-peaks">
        {peaks.map((p, i) => (
          <div className="wf-peak" key={p.hour}>
            <div className="wf-time">{p.hour}</div>
            <div className="wf-lbl">{i === 0 ? 'Peak Hour' : `#${i + 1} Peak`}</div>
            <div className="wf-cnt">{p.count} cases</div>
          </div>
        ))}
      </div>

      {/* Hourly bar chart */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd">
          <div>
             <div className="card-title">Hourly Case Assignment (24h)</div>
             {selectedIdx !== -1 && (
               <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>
                 {hours[selectedIdx]}: {hourVals[selectedIdx]} cases - cumulative Σ{hourVals.slice(0, selectedIdx + 1).reduce((a,b)=>a+b, 0)} | click same bar or empty area to reset
               </div>
             )}
          </div>
          <span className="chip chip-red">Bar Chart</span>
        </div>
        <div className="card-body">
          <ChartWidget type="bar" data={hourlyData} options={barOpts} height={260} />
        </div>
      </div>
      
      {/* Active Users Panel */}
      {selectedIdx !== -1 && (
        <div className="card" style={{ marginBottom: '1.5rem', background: '#f8fafc', border: '1px solid var(--blue-l)' }}>
          <div className="card-hd">
            <div className="card-title">Active Resources at {hours[selectedIdx]}</div>
            <span className="chip chip-blue">{activeUsers.length} Users Active</span>
          </div>
          <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '10px' }}>
            {activeUsers.map(([emp, count]) => (
              <div key={emp} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6, padding: '10px', textAlign: 'center', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                <div style={{ fontSize: 24, marginBottom: 4 }}><i className="fa-solid fa-user-tie" style={{ color: 'var(--blue)' }}></i></div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={emp}>{emp}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--blue-d)', marginTop: 4 }}>{count} <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text3)' }}>cases</span></div>
              </div>
            ))}
            {activeUsers.length === 0 && <div className="empty-state" style={{ gridColumn: '1 / -1' }}>No users found for this hour.</div>}
          </div>
        </div>
      )}

      {/* Time of day pie + Shift summary */}
      <div className="grid-2">
        <div className="card">
          <div className="card-hd">
            <div className="card-title">Time-of-Day Share</div>
            <span className="chip chip-red">Pie</span>
          </div>
          <div className="card-body">
            <ChartWidget type="pie" data={todData} options={{ plugins: { legend: { position: 'bottom' }, datalabels: { display: false } } }} height={240} />
          </div>
        </div>
        <div className="card">
          <div className="card-hd">
            <div className="card-title">Shift Distribution</div>
            <span className="chip chip-blue">Summary</span>
          </div>
          <div className="card-body">
            {shifts.map(s => (
              <div className="prog-row" key={s.label}>
                <div className="prog-lbl">{s.label}</div>
                <div className="prog-track">
                  <div className="prog-fill" style={{ width: `${(s.count / totalCases * 100).toFixed(1)}%`, background: s.color }} />
                </div>
                <div className="prog-val">{s.count} ({(s.count / totalCases * 100).toFixed(1)}%)</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
