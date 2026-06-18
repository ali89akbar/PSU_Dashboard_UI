import React from 'react';
import { useData } from '../context/DataContext';
import ublLogo from "../assets/UBL.png";

const NAV_ITEMS = [
  { section: 'Overview', items: [
    { key: 'home',      icon: 'fa-solid fa-house',             label: 'Home' },
  ]},
  { section: 'Analytics', items: [
    { key: 'analytics', icon: 'fa-solid fa-chart-line',        label: 'Case Analytics' },
    { key: 'cleared',   icon: 'fa-solid fa-circle-check',      label: 'Cleared Analysis' },
    { key: 'dept',      icon: 'fa-solid fa-building',          label: 'Dept Hold Analytics' },
    { key: 'tatpage',   icon: 'fa-solid fa-stopwatch',         label: 'TAT Analysis' },
    { key: 'workflow',  icon: 'fa-regular fa-clock',           label: 'Workflow Time' },
    { key: 'tpc',       icon: 'fa-solid fa-map-location-dot',  label: 'TPC City Share' },
    { key: 'fifi',      icon: 'fa-solid fa-magnifying-glass',  label: 'FIFI Analysis' },
  ]},
];

export default function Sidebar() {
  const { activePage, setActivePage } = useData();

  return (
    <nav className="sidebar">
      <div className="sb-brand">
        <div className="sb-logo">
          <img src={ublLogo} alt="" className="imgs" />
        </div>
        <div>
          <div className="sb-brand-name">PSU Ops</div>
          <div className="sb-brand-sub">Dashboard</div>
        </div>
      </div>
      <div className="sb-nav">
        {NAV_ITEMS.map(section => (
          <React.Fragment key={section.section}>
            <div className="sb-section">{section.section}</div>
            {section.items.map(item => (
              <div
                key={item.key}
                className={`nav-item ${activePage === item.key ? 'active' : ''}`}
                onClick={() => setActivePage(item.key)}
              >
                <span className="ni"><i className={item.icon}></i></span> {item.label}
              </div>
            ))}
          </React.Fragment>
        ))}
      </div>
      <div className="sb-footer">
        <b>UBL</b> PSU<br />Intelligence Platform
      </div>
    </nav>
  );
}
