import React from 'react';
import { useData } from '../context/DataContext';

const PMETA = {
  home:      { t: 'Overview',           s: 'Case Management Dashboard' },
  analytics: { t: 'Case Analytics',     s: 'Comparison & trend analysis' },
  cleared:   { t: 'Cleared Analysis',   s: 'PSU Remarks breakdown for cleared cases' },
  dept:      { t: 'Dept Hold Analytics', s: '1st & 2nd hold reason breakdown' },
  tatpage:   { t: 'TAT Analysis',       s: 'Employee vs Department turnaround time' },
  workflow:  { t: 'Workflow Time',       s: '24-hour case assignment pattern' },
  tpc:       { t: 'TPC City Share',     s: 'City-wise discrepancy distribution' },
  fifi:      { t: 'FIFI Analysis',      s: 'Resolved & Arranged by FIFI' },
};

export default function Topbar() {
  const { fileName, resetApp, activePage } = useData();
  const meta = PMETA[activePage] || PMETA.home;

  return (
    <header className="topbar">
      <div className="tb-title-area">
        <div className="tb-title">{meta.t}</div>
        <div className="tb-sub">{meta.s}</div>
      </div>
      <div className="tb-right">
        <span className="tb-chip">{fileName}</span>
        <button className="btn-newfile" onClick={resetApp}>↑ New File</button>
      </div>
    </header>
  );
}
