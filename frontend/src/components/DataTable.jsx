import React, { useState, useMemo } from 'react';
import { getSortedCols, statusBadge, scenarioBadgeClass, downloadCSV } from '../utils/chartHelpers';

const PAGE_SIZE = 25;

export default function DataTable({ rows = [], columns = [], title = 'Cases', subtitle = '', showExport = true }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const sortedCols = useMemo(() => getSortedCols(columns), [columns]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    let data = q
      ? rows.filter(r => columns.some(c => String(r[c] ?? '').toLowerCase().includes(q)))
      : rows;
    if (sortCol) {
      data = [...data].sort((a, b) => {
        const av = String(a[sortCol] ?? '');
        const bv = String(b[sortCol] ?? '');
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    return data;
  }, [rows, columns, search, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const paged = filtered.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);

  const handleSort = (col) => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('asc'); }
    setPage(1);
  };

  const handleExport = () => downloadCSV(`${title}.csv`, filtered, sortedCols);

  const getCellClass = (col) => {
    if (col === 'EMPLOYEE_TAT' || col === 'HOLD_TAT') return 'style="font-weight:700;color:var(--blue-d)"';
    return '';
  };

  const renderCell = (row, col) => {
    const v = String(row[col] ?? '');
    if (col === 'FINAL_STATUS') {
      return <td key={col}><span className={`badge ${statusBadge(v)}`}>{v}</span></td>;
    }
    if (col === 'TAT_SCENARIO') {
      return <td key={col}><span className={`sc-badge ${scenarioBadgeClass(v)}`}>{v}</span></td>;
    }
    if (col === 'EMPLOYEE_TAT' || col === 'HOLD_TAT') {
      return <td key={col} style={{ fontWeight: 700, color: 'var(--blue-d)' }}>{v}</td>;
    }
    return <td key={col} title={v}>{v}</td>;
  };

  return (
    <div className="card">
      <div className="card-hd">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{subtitle || `${filtered.length} records`}</div>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="search-inp"
            placeholder="Search records…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
          {showExport && (
            <button className="btn-sm btn-csv" onClick={handleExport}>⬇ Export</button>
          )}
        </div>
      </div>
      <div className="tbl-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              {sortedCols.map(c => (
                <th key={c} title={c} onClick={() => handleSort(c)}>
                  {c} {sortCol === c ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr><td colSpan={sortedCols.length + 1} className="empty-state">No records found</td></tr>
            ) : paged.map((row, i) => (
              <tr key={i}>
                <td className="row-num">{(curPage - 1) * PAGE_SIZE + i + 1}</td>
                {sortedCols.map(col => renderCell(row, col))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={() => setPage(1)} disabled={curPage === 1}>«</button>
          <button onClick={() => setPage(p => p - 1)} disabled={curPage === 1}>‹</button>
          <span className="pg-info">Page {curPage} of {totalPages} ({filtered.length} records)</span>
          <button onClick={() => setPage(p => p + 1)} disabled={curPage === totalPages}>›</button>
          <button onClick={() => setPage(totalPages)} disabled={curPage === totalPages}>»</button>
        </div>
      )}
    </div>
  );
}
