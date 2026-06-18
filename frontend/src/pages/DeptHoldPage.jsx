import React, { useMemo } from 'react';
import { useData } from '../context/DataContext';
import ChartWidget from '../components/ChartWidget';
import DataTable from '../components/DataTable';
import { COLORS, topN } from '../utils/chartHelpers';

export default function DeptHoldPage() {
  const { apiData, getFilteredDatasets } = useData();
  const fd = useMemo(() => getFilteredDatasets(), [getFilteredDatasets]);
  if (!apiData || !fd) return <div className="empty-state">No data loaded.</div>;

  const an = apiData.analytics || {};
  const hold1Dist = an.hold1_dist || {};
  const hold2Dist = an.hold2_dist || {};
  const holdRows  = fd.hold || [];

  // Hold1 charts
  const h1Top = topN(hold1Dist, 10);
  const h1Max = Math.max(...h1Top.map(([,v]) => v), 1);
  const h1DonutData = {
    labels: Object.keys(hold1Dist),
    datasets: [{ data: Object.values(hold1Dist), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  // Hold2 charts
  const h2Top = topN(hold2Dist, 10);
  const h2Max = Math.max(...h2Top.map(([,v]) => v), 1);
  const h2DonutData = {
    labels: Object.keys(hold2Dist),
    datasets: [{ data: Object.values(hold2Dist), backgroundColor: COLORS, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
  };

  const donutOpts = { cutout: '55%', plugins: { legend: { position: 'bottom', labels: { font: { size: 10 } } } } };

  const BarRows = ({ dist, max, total }) => (
    <div>
      {topN(dist, 10).map(([label, val]) => (
        <div className="dbar-row" key={label}>
          <span className="dbar-lbl" title={label}>{label.length > 22 ? label.slice(0,22)+'…' : label}</span>
          <div className="dbar-track">
            <div className="dbar-fill" style={{ width: `${(val/max*100).toFixed(1)}%` }}>
              <span className="dbar-cnt">{val}</span>
            </div>
          </div>
          <span className="dbar-pct">{total ? (val/total*100).toFixed(1) : 0}%</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="page active" id="pg-dept">
      <div className="sec-hd">
        <div>
          <div className="sec-title">Department Hold Analytics</div>
          <div className="sec-sub">1st Hold = TPC doc revert · 2nd Hold = Compliance approval</div>
        </div>
        <span className="chip chip-amber">{holdRows.length} Hold Cases</span>
      </div>

      {/* 1st Hold */}
      <div className="sec-hd" style={{ marginTop: '.5rem' }}>
        <div><div className="sec-title" style={{ fontSize: 15 }}>1st Hold Reasons (TPC Revert)</div></div>
        <span className="chip chip-red">Hold Reason 1</span>
      </div>
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Distribution</div></div>
          <div className="card-body">
            {Object.keys(hold1Dist).length > 0
              ? <ChartWidget type="doughnut" data={h1DonutData} options={donutOpts} height={260} />
              : <div className="empty-state">No 1st hold data</div>}
          </div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Top Hold Reasons</div></div>
          <div className="card-body">
            {Object.keys(hold1Dist).length > 0
              ? <BarRows dist={hold1Dist} max={h1Max} total={holdRows.length} />
              : <div className="empty-state">No 1st hold data</div>}
          </div>
        </div>
      </div>

      {/* 2nd Hold */}
      <div className="sec-hd">
        <div><div className="sec-title" style={{ fontSize: 15 }}>2nd Hold Reasons (Compliance Approval)</div></div>
        <span className="chip chip-blue">Hold Reason 2</span>
      </div>
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-hd"><div className="card-title">Distribution</div></div>
          <div className="card-body">
            {Object.keys(hold2Dist).length > 0
              ? <ChartWidget type="doughnut" data={h2DonutData} options={donutOpts} height={260} />
              : <div className="empty-state">No 2nd hold data</div>}
          </div>
        </div>
        <div className="card">
          <div className="card-hd"><div className="card-title">Top Compliance Reasons</div></div>
          <div className="card-body">
            {Object.keys(hold2Dist).length > 0
              ? <BarRows dist={hold2Dist} max={h2Max} total={holdRows.length} />
              : <div className="empty-state">No 2nd hold data</div>}
          </div>
        </div>
      </div>

      {/* Detail Table */}
      <DataTable rows={holdRows} columns={apiData.columns || []} title="Hold Cases Detail" subtitle={`${holdRows.length} hold records`} />
    </div>
  );
}
