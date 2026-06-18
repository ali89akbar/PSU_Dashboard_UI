import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import { COLORS, minsToStr } from '../utils/chartHelpers';

const TAT_LABELS = ['0-15 min','16-30 min','31-45 min','46-60 min','61-90 min','91-120 min','>120 min'];
const SCENARIO_LABELS = { NO_HOLD:'No Hold', ONE_HOLD_1ST:'1st Hold Only', ONE_HOLD_2ND:'2nd Hold Only', TWO_HOLDS:'Both Holds', INCOMPLETE:'Incomplete', NO_ASSIGN_DATE:'No Assign Date' };

function tatClass(avg) {
  if (avg <= 30) return 'tat-ok';
  if (avg <= 60) return 'tat-warn';
  return 'tat-bad';
}

export default function TATPage() {
  const { apiData } = useData();
  const [empSearch, setEmpSearch] = useState('');
  const [drillEmp, setDrillEmp] = useState(null);
  
  // Chart selection states for cumulative pie sums
  const [empTatIdx, setEmpTatIdx] = useState(-1);
  const [holdTatIdx, setHoldTatIdx] = useState(-1);

  if (!apiData) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const empSummary  = an.emp_tat_summary || {};
  const scenarioDist= an.scenario_dist   || {};
  const avgEmpTAT   = an.avg_emp_tat;
  const avgHoldTAT  = an.avg_hold_tat;
  const empTatBkts  = an.emp_tat_buckets  || {};
  const holdTatBkts = an.hold_tat_buckets || {};

  // Summary boxes
  const boxes = [
    { icon: '⏱️', label: 'Avg Employee TAT', val: avgEmpTAT ? minsToStr(avgEmpTAT) : '—', sub: 'PSU processing time' },
    { icon: '⏸️', label: 'Avg Hold TAT',     val: avgHoldTAT ? minsToStr(avgHoldTAT) : '—', sub: 'Department wait time' },
    { icon: '📋', label: 'Employees Tracked', val: Object.keys(empSummary).length, sub: 'With TAT data' },
  ];

  // Scenario bars
  const scenMax = Math.max(...Object.values(scenarioDist), 1);
  const total   = Object.values(scenarioDist).reduce((a,b) => a+b, 0) || 1;

  // Pie sum logic helper
  const getPieSumData = (bkts, selectedIdx, baseColor) => {
    const rawVals = TAT_LABELS.map(l => bkts[l] || 0);
    if (selectedIdx === -1) {
      return { 
        data: rawVals, 
        bg: rawVals.map(() => baseColor), 
        label: 'Cases' 
      };
    }
    let sum = 0;
    const cumVals = rawVals.map((v, i) => {
      if (i <= selectedIdx) { sum += v; return sum; }
      return null;
    });
    const cumBg = rawVals.map((_, i) => i <= selectedIdx ? baseColor : 'rgba(180,180,180,0.2)');
    return { data: cumVals, bg: cumBg, label: `Cumulative (up to ${TAT_LABELS[selectedIdx]})` };
  };

  const empTatRes = getPieSumData(empTatBkts, empTatIdx, 'rgba(22,163,74,0.75)');
  const holdTatRes = getPieSumData(holdTatBkts, holdTatIdx, 'rgba(217,119,6,0.75)');

  // Emp TAT chart
  const empTatData = {
    labels: TAT_LABELS,
    datasets: [{ label: empTatRes.label, data: empTatRes.data, backgroundColor: empTatRes.bg, borderRadius: 5 }],
  };
  // Hold TAT chart
  const holdTatData = {
    labels: TAT_LABELS,
    datasets: [{ label: holdTatRes.label, data: holdTatRes.data, backgroundColor: holdTatRes.bg, borderRadius: 5 }],
  };

  // Side-by-side comparison
  const empNames = Object.keys(empSummary).slice(0, 12);
  const cmpData = {
    labels: empNames,
    datasets: [
      { label: 'Emp TAT (min)', data: empNames.map(n => empSummary[n]?.avg || 0), backgroundColor: 'rgba(22,163,74,0.75)', borderRadius: 4 },
      { label: 'Hold TAT (min)', data: empNames.map(n => {
        const cases = empSummary[n]?.cases || [];
        const holdTats = cases.map(c => c.hold_tat).filter(t => t != null && t > 0);
        return holdTats.length ? holdTats.reduce((a,b)=>a+b,0)/holdTats.length : 0;
      }), backgroundColor: 'rgba(217,119,6,0.75)', borderRadius: 4 },
    ],
  };
  
  const mkBarOpts = (selectedIdx, setIdx) => ({
    plugins: { 
      legend: { display: selectedIdx !== -1 },
      datalabels: { formatter: (val) => (!val) ? '' : (selectedIdx !== -1 ? 'Σ' + val : val) }
    },
    scales: { x: { grid: { display: false } }, y: { grid: { color: '#E2E5EE' } } },
    onClick: (evt, elements) => {
      if (!elements.length) { setIdx(-1); return; }
      const idx = elements[0].index;
      setIdx(selectedIdx === idx ? -1 : idx);
    }
  });

  const cmpOpts = { plugins: { legend: { position: 'bottom' }, datalabels: { display: false } }, scales: { x: { grid: { display: false }, ticks: { font: { size: 9 } } }, y: { grid: { color: '#E2E5EE' } } } };

  const filteredEmps = useMemo(() => {
    const q = empSearch.toLowerCase();
    return Object.entries(empSummary)
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .sort((a,b) => b[1].avg - a[1].avg);
  }, [empSummary, empSearch]);

  const activeDrillData = drillEmp ? empSummary[drillEmp] : null;

  return (
    <div className="page active" id="pg-tatpage">
      <div className="sec-hd">
        <div>
          <div className="sec-title">TAT Analysis — Employee vs Department</div>
          <div className="sec-sub">Calculated from assign / hold / PSU remark timestamps · Click employee row to see case-by-case breakdown at bottom</div>
        </div>
      </div>

      {/* Summary boxes */}
      <div className="tat-summary-grid">
        {boxes.map(b => (
          <div className="tat-box" key={b.label}>
            <div className="tat-box-icon">{b.icon}</div>
            <div className="tat-box-label">{b.label}</div>
            <div className="tat-box-val">{b.val}</div>
            <div className="tat-box-sub">{b.sub}</div>
          </div>
        ))}
      </div>

      {/* Scenario bars */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd"><div className="card-title">Hold Scenario Distribution</div><span className="chip chip-red">How cases were processed</span></div>
        <div className="card-body">
          {Object.entries(scenarioDist).map(([sc, val]) => (
            <div className="dbar-row" key={sc}>
              <span className="dbar-lbl">{SCENARIO_LABELS[sc] || sc}</span>
              <div className="dbar-track">
                <div className="dbar-fill blue" style={{ width: `${(val/scenMax*100).toFixed(1)}%` }}>
                  <span className="dbar-cnt">{val}</span>
                </div>
              </div>
              <span className="dbar-pct">{(val/total*100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* TAT distribution charts */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Employee TAT Distribution</div><span className="chip chip-green">PSU Processing Time</span></div>
          <div className="card-body"><ChartWidget type="bar" data={empTatData} options={mkBarOpts(empTatIdx, setEmpTatIdx)} height={240} /></div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Hold/Dept TAT Distribution</div><span className="chip chip-amber">Department Wait Time</span></div>
          <div className="card-body"><ChartWidget type="bar" data={holdTatData} options={mkBarOpts(holdTatIdx, setHoldTatIdx)} height={240} /></div>
        </div>
      </div>

      {/* Side-by-side */}
      {empNames.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-hd"><div className="card-title">Employee TAT vs Hold TAT — Side by Side</div><span className="chip chip-red">Comparison</span></div>
          <div className="card-body"><ChartWidget type="bar" data={cmpData} options={cmpOpts} height={260} /></div>
        </div>
      )}

      {/* Employee summary table */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-hd">
          <div>
            <div className="card-title">Per-Employee TAT Summary</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Click a row to load case-by-case detail below</div>
          </div>
          <input className="search-inp" placeholder="Search employee…" value={empSearch} onChange={e => setEmpSearch(e.target.value)} />
        </div>
        <div className="tbl-scroll" style={{ maxHeight: 400 }}>
          <table className="emp-tat-tbl">
            <thead><tr>
              <th>#</th><th>Employee</th><th>Cases</th>
              <th>Avg Emp TAT</th><th>Min</th><th>Max</th><th>Rating</th>
            </tr></thead>
            <tbody>
              {filteredEmps.map(([name, s], i) => (
                <React.Fragment key={name}>
                  <tr onClick={() => setDrillEmp(drillEmp === name ? null : name)} style={{ cursor: 'pointer', background: drillEmp === name ? 'var(--bg-deep)' : 'transparent' }}>
                    <td className="row-num">{i+1}</td>
                    <td><strong>{name}</strong></td>
                    <td>{s.total_cases}</td>
                    <td><span className={`tat-pill ${tatClass(s.avg)}`}>{minsToStr(s.avg)}</span></td>
                    <td>{minsToStr(s.min)}</td>
                    <td>{minsToStr(s.max)}</td>
                    <td>
                      {s.avg <= 30 ? '🟢 Good' : s.avg <= 60 ? '🟡 Moderate' : '🔴 High'}
                    </td>
                  </tr>
                  {drillEmp === name && (
                    <tr>
                      <td colSpan="7" style={{ padding: 0, borderBottom: '2px solid var(--blue)' }}>
                        <div style={{ padding: '1rem', background: 'var(--surface2)', animation: 'slideUp 0.2s ease' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
                            <div className="case-drill-title">{name} — Case Detail</div>
                            <button className="btn-sm btn-cls" onClick={() => setDrillEmp(null)}>✕ Close</button>
                          </div>
                          <div className="tbl-scroll" style={{ maxHeight: 350 }}>
                            <table className="case-drill-tbl">
                              <thead><tr>
                                <th>#</th><th>Case ID</th><th>Assign Time</th>
                                <th>Emp TAT</th><th>Hold TAT</th><th>Status</th><th>Scenario</th><th>TPC</th><th>PSU Remark</th>
                              </tr></thead>
                              <tbody>
                                {(s.cases || []).map((c, ci) => (
                                  <tr key={ci}>
                                    <td>{ci+1}</td>
                                    <td>{c.case_id}</td>
                                    <td>{c.assign_time}</td>
                                    <td style={{ fontWeight: 700, color: 'var(--blue-d)' }}>{c.emp_tat_str}</td>
                                    <td>{c.hold_tat_str}</td>
                                    <td>{c.status}</td>
                                    <td><span className={`sc-badge ${c.scenario === 'NO_HOLD' ? 'sc-no' : c.scenario?.includes('1') ? 'sc-1h' : 'sc-2h'}`}>{c.scenario}</span></td>
                                    <td>{c.tpc}</td>
                                    <td>{c.psu_remark}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
