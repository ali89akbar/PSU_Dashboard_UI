import React, { useState } from 'react';
import DataTable from './DataTable';

import {
  getPSU, getHold1, getHold2, getAssess,
  isNonDisc, isDisc, isFifiCase, isAfterFifiCG, isAfterTPC, isAfterTPC_CG, isAfterCGDisc,
  isComplianceHold, isTPCHold, isCancelledOrDupCase, isDirectCase, isPureWaitingCase
} from '../utils/filterHelpers';

const Card = ({ icon, label, count, pct, color, colorLt, onClick }) => (
  <div className="kpi" onClick={onClick} style={{ '--kc': color, '--kb': colorLt, '--kt': color, cursor: 'pointer' }}>
    <div className="kpi-top">
      <div className="kpi-icon"><i className={`fa-solid ${icon}`}></i></div>
      <span className="kpi-delta" style={{ color }}>{pct}</span>
    </div>
    <div className="kpi-label">{label}</div>
    <div className="kpi-val">{count}</div>
  </div>
);

export default function HomePageDrill({ totalRows, onClose, initialView = 'total' }) {
  const [viewPath, setViewPath] = useState([initialView]);
  const [activeTable, setActiveTable] = useState(null);

  const currentView = viewPath[viewPath.length - 1];

  const discRows = totalRows.filter(isDisc);
  const nonDiscRows = totalRows.filter(isNonDisc);

  const navigate = (view) => {
    setViewPath([...viewPath, view]);
    setActiveTable(null);
  };

  const jumpTo = (idx) => {
    setViewPath(viewPath.slice(0, idx + 1));
    setActiveTable(null);
  };

  const renderBreadcrumb = () => {
    const labels = {
      'total': `Total Received (${totalRows.length})`,
      'discrepant': `Discrepant (${discRows.length})`,
      'non-discrepant': `Non-Discrepant (${nonDiscRows.length})`,
      'hold-breakdown': `Discrepant Hold (${discRows.filter(isComplianceHold).length + discRows.filter(isTPCHold).length})`,
      'fifi-breakdown': `FIFI Drill (${discRows.filter(isFifiCase).length})`
    };

    return (
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {viewPath.map((v, i) => (
          <React.Fragment key={i}>
            <div 
              style={{ padding: '4px 12px', background: i === viewPath.length - 1 ? 'var(--blue)' : 'var(--surface2)', color: i === viewPath.length - 1 ? '#fff' : 'var(--text2)', borderRadius: '4px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
              onClick={() => jumpTo(i)}
            >
              {labels[v] || v}
            </div>
            {i < viewPath.length - 1 && <i className="fa-solid fa-chevron-right" style={{ color: 'var(--text3)', fontSize: 11 }}></i>}
          </React.Fragment>
        ))}
        {activeTable && (
           <React.Fragment>
             <i className="fa-solid fa-chevron-right" style={{ color: 'var(--text3)', fontSize: 11 }}></i>
             <div style={{ padding: '4px 12px', background: 'var(--blue)', color: '#fff', borderRadius: '4px', fontSize: 13, fontWeight: 600 }}>
               {activeTable.title}
             </div>
           </React.Fragment>
        )}
      </div>
    );
  };

  const getPct = (n, total) => total ? (n / total * 100).toFixed(1) + '%' : '-';

  const renderTotal = () => (
    <>
      <div className="sec-hd" style={{ marginBottom: '1rem' }}>
        <div><div className="sec-title" style={{ fontSize: 15 }}>Total Case Breakdown</div><div className="sec-sub">{totalRows.length} total cases · click a card to drill further</div></div>
      </div>
      <div className="kpi-grid">
        <Card icon="fa-triangle-exclamation" label="Discrepant Cases" count={discRows.length} pct={getPct(discRows.length, totalRows.length)} color="var(--red)" colorLt="var(--red-lt)" onClick={() => navigate('discrepant')} />
        <Card icon="fa-check" label="Non-Discrepant Cases" count={nonDiscRows.length} pct={getPct(nonDiscRows.length, totalRows.length)} color="var(--green-d)" colorLt="rgba(22,163,74,.15)" onClick={() => navigate('non-discrepant')} />
      </div>
    </>
  );

  const renderDiscrepant = () => {
    const fifi = discRows.filter(isFifiCase);
    const fifiCG = discRows.filter(isAfterFifiCG);
    const tpc = discRows.filter(isAfterTPC);
    const tpcCG = discRows.filter(isAfterTPC_CG);
    const afterCG = discRows.filter(isAfterCGDisc);
    const compHold = discRows.filter(isComplianceHold);
    const tpcHold = discRows.filter(isTPCHold);
    const totalHold = compHold.length + tpcHold.length;
    const cancel = discRows.filter(isCancelledOrDupCase);
    const total = discRows.length;

    return (
      <>
        <div className="sec-hd" style={{ marginBottom: '1rem' }}>
          <div><div className="sec-title" style={{ fontSize: 15 }}>Discrepant Cases</div><div className="sec-sub">{total} discrepant · click a card to view detail</div></div>
        </div>
        <div className="kpi-grid">
          <Card icon="fa-handshake" label="FIFI" count={fifi.length} pct={getPct(fifi.length, total)} color="var(--blue-d)" colorLt="rgba(30,95,168,.15)" onClick={() => navigate('fifi-breakdown')} />
          <Card icon="fa-link" label="CL Issued After FIFI/CG" count={fifiCG.length} pct={getPct(fifiCG.length, total)} color="var(--blue)" colorLt="var(--blue-l)" onClick={() => setActiveTable({ title: `CL Issued After FIFI/CG (${fifiCG.length})`, rows: fifiCG })} />
          <Card icon="fa-globe" label="CL Issued After TPC" count={tpc.length} pct={getPct(tpc.length, total)} color="var(--teal-d)" colorLt="var(--teal-l)" onClick={() => setActiveTable({ title: `CL Issued After TPC (${tpc.length})`, rows: tpc })} />
          <Card icon="fa-code-branch" label="CL Issued After TPC/CG" count={tpcCG.length} pct={getPct(tpcCG.length, total)} color="var(--purple)" colorLt="rgba(88,28,220,.15)" onClick={() => setActiveTable({ title: `CL Issued After TPC/CG (${tpcCG.length})`, rows: tpcCG })} />
          <Card icon="fa-building-columns" label="CL Issued After CG" count={afterCG.length} pct={getPct(afterCG.length, total)} color="var(--red)" colorLt="var(--red-lt)" onClick={() => setActiveTable({ title: `CL Issued After CG (${afterCG.length})`, rows: afterCG })} />
          <Card icon="fa-clock" label="Discrepant Hold" count={totalHold} pct={getPct(totalHold, total)} color="var(--orange)" colorLt="rgba(234,88,12,.15)" onClick={() => navigate('hold-breakdown')} />
          <Card icon="fa-ban" label="Case Closed - Time Barred / Dup" count={cancel.length} pct={getPct(cancel.length, total)} color="var(--slate)" colorLt="rgba(100,116,139,.15)" onClick={() => setActiveTable({ title: `Case Closed - Time Barred / Duplicate (${cancel.length})`, rows: cancel })} />
        </div>
      </>
    );
  };

  const renderHoldBreakdown = () => {
    const compHold = discRows.filter(isComplianceHold);
    const tpcHold = discRows.filter(isTPCHold);
    const total = compHold.length + tpcHold.length;

    return (
      <>
        <div className="sec-hd" style={{ marginBottom: '1rem' }}>
          <div><div className="sec-title" style={{ fontSize: 15 }}>Discrepant Hold Breakdown</div><div className="sec-sub">{total} hold cases · click a card to view records</div></div>
        </div>
        <div className="kpi-grid">
          <Card icon="fa-building-columns" label="Compliance Hold Cases" count={compHold.length} pct={getPct(compHold.length, total)} color="var(--blue)" colorLt="rgba(30,95,168,.15)" onClick={() => setActiveTable({ title: `Compliance Hold Cases (${compHold.length})`, rows: compHold })} />
          <Card icon="fa-clock" label="TPC Hold Cases" count={tpcHold.length} pct={getPct(tpcHold.length, total)} color="var(--amber)" colorLt="rgba(217,119,6,.15)" onClick={() => setActiveTable({ title: `TPC Hold Cases (${tpcHold.length})`, rows: tpcHold })} />
        </div>
      </>
    );
  };

  const renderFifiBreakdown = () => {
    const fifi = discRows.filter(isFifiCase);
    const resolved = fifi.filter(r => getPSU(r).includes('RESOLVED BY FIFI'));
    const arranged = fifi.filter(r => getPSU(r).includes('ARRANGED BY FIFI'));
    const fifiCG = discRows.filter(isAfterFifiCG);
    const total = resolved.length + arranged.length + fifiCG.length;

    return (
      <>
        <div className="sec-hd" style={{ marginBottom: '1rem' }}>
          <div><div className="sec-title" style={{ fontSize: 15 }}>FIFI Drill Breakdown</div><div className="sec-sub">{total} FIFI related cases</div></div>
        </div>
        <div className="kpi-grid">
          <Card icon="fa-check-double" label="Resolved by FIFI" count={resolved.length} pct={getPct(resolved.length, total)} color="var(--blue)" colorLt="rgba(30,95,168,.15)" onClick={() => setActiveTable({ title: `Resolved by FIFI (${resolved.length})`, rows: resolved })} />
          <Card icon="fa-hand-holding-hand" label="Arranged by FIFI" count={arranged.length} pct={getPct(arranged.length, total)} color="var(--teal)" colorLt="rgba(13,148,136,.15)" onClick={() => setActiveTable({ title: `Arranged by FIFI (${arranged.length})`, rows: arranged })} />
          <Card icon="fa-link" label="CL Issued After FIFI/CG" count={fifiCG.length} pct={getPct(fifiCG.length, total)} color="var(--purple)" colorLt="rgba(88,28,220,.15)" onClick={() => setActiveTable({ title: `CL Issued After FIFI/CG (${fifiCG.length})`, rows: fifiCG })} />
        </div>
      </>
    );
  };

  const renderNonDiscrepant = () => {
    const direct = nonDiscRows.filter(isDirectCase);
    const wait = nonDiscRows.filter(isPureWaitingCase);
    const total = nonDiscRows.length;

    return (
      <>
        <div className="sec-hd" style={{ marginBottom: '1rem' }}>
          <div><div className="sec-title" style={{ fontSize: 15 }}>Non-Discrepant Cases</div><div className="sec-sub">{total} non-discrepant cases</div></div>
        </div>
        <div className="kpi-grid">
          <Card icon="fa-circle-check" label="No Anomalies Found" count={direct.length} pct={getPct(direct.length, total)} color="var(--green)" colorLt="rgba(22,163,74,.15)" onClick={() => setActiveTable({ title: `No Anomalies Found - Direct Cases (${direct.length})`, rows: direct })} />
          <Card icon="fa-hourglass-half" label="VT Awaited / Pending" count={wait.length} pct={getPct(wait.length, total)} color="var(--amber)" colorLt="rgba(217,119,6,.15)" onClick={() => setActiveTable({ title: `VT Awaited / Pending Cases (${wait.length})`, rows: wait })} />
        </div>
      </>
    );
  };

  return (
    <div className="card" style={{ marginTop: '1.5rem', border: '2px solid var(--blue-l)' }} ref={el => el && setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)}>
      <div className="card-hd">
        <div className="card-title">Hierarchy Drill Down</div>
        <button className="btn-sm btn-cls" onClick={onClose}>✕ Close</button>
      </div>
      <div className="card-body">
        {renderBreadcrumb()}
        {!activeTable && currentView === 'total' && renderTotal()}
        {!activeTable && currentView === 'discrepant' && renderDiscrepant()}
        {!activeTable && currentView === 'hold-breakdown' && renderHoldBreakdown()}
        {!activeTable && currentView === 'fifi-breakdown' && renderFifiBreakdown()}
        {!activeTable && currentView === 'non-discrepant' && renderNonDiscrepant()}

        {activeTable && (
          <div style={{ marginTop: '1.5rem' }}>
            <DataTable 
               rows={activeTable.rows} 
               columns={Object.keys(activeTable.rows[0] || {})} 
               title={activeTable.title} 
               subtitle={`${activeTable.rows.length} records`} 
            />
          </div>
        )}
      </div>
    </div>
  );
}
