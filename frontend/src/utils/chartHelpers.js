/**
 * Shared chart helpers — mirrors the original vanilla JS logic
 */

export const COLORS = [
  'rgba(22,163,74,0.75)',
  '#1E5FA8',
  '#16A34A',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  '#003A8F',
  '#B8860B',
  '#2563EB',
  '#0891B2',
  '#EA580C',
  '#65A30D',
  '#C8102E',
];

export const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  layout: { padding: { top: 25 } },
  plugins: {
    legend: {
      position: 'bottom',
      labels: { font: { size: 11 }, padding: 10, color: '#5A6280' },
    },
  },
};

/** Destroy a chart if it exists on a canvas ref */
export function destroyChart(chartRef) {
  if (chartRef.current) {
    chartRef.current.destroy();
    chartRef.current = null;
  }
}

/** Build sorted bar data from a distribution object, top N */
export function topN(distObj, n = 10) {
  return Object.entries(distObj || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

/** Minutes → "2h 14m" */
export function minsToStr(m) {
  if (m === null || m === undefined) return '—';
  if (m < 0) return '0m';
  const h = Math.floor(m / 60);
  const mn = Math.floor(m % 60);
  return h ? `${h}h ${mn}m` : `${mn}m`;
}

/** Badge CSS class by status */
export function statusBadge(status) {
  switch ((status || '').toUpperCase()) {
    case 'CLEARED':   return 'b-cleared';
    case 'HOLD':      return 'b-hold';
    case 'CLOSED':    return 'b-closed';
    case 'DUPLICATE': return 'b-dup';
    default:          return 'b-hit';
  }
}

/** Scenario badge class */
export function scenarioBadgeClass(sc) {
  switch (sc) {
    case 'NO_HOLD':      return 'sc-no';
    case 'ONE_HOLD_1ST': return 'sc-1h';
    case 'TWO_HOLDS':    return 'sc-2h';
    default:             return 'sc-inc';
  }
}

/** Priority column order for tables */
export const PRIORITY_COLS = [
  'S.NO', 'SNO',
  'CASE ASSIGN DATE AND TIME',
  'CASE ASSIGNED TO', 'AUTHORIZED BY',
  'BUSINESS TYPE', 'TPC', 'TYPE',
  'UBL CUSTOMER NAME & ADDRESS',
  'SYSTEM CASE ID',
  'UBL TRADE OPERATIONS REFERENCE NO',
  'SAME DAY DUPLICATION', 'CURR',
  'DOCUMENT/ TRANSACTION AMOUNT',
  'INITIAL ASSESSMENT (HIT / CLEARED)',
  'HIT DETAILS',
  '1ST HOLD REASON', '1ST HOLD TIME',
  '2ND HOLD REASON', '2ND HOLD TIME',
  'PSU REMARKS', 'PSU REMARKS TIME',
  'EMPLOYEE_TAT', 'HOLD_TAT', 'TAT_SCENARIO', 'TAT',
];

/** Sort columns by priority order */
export function getSortedCols(cols) {
  if (!cols) return [];
  const upper = cols.map(c => c.toUpperCase());
  const ordered = [];
  PRIORITY_COLS.forEach(p => {
    const idx = upper.indexOf(p.toUpperCase());
    if (idx !== -1 && !ordered.includes(cols[idx])) ordered.push(cols[idx]);
  });
  cols.forEach(c => { if (!ordered.includes(c)) ordered.push(c); });
  return ordered;
}

/** Safe escape for display */
export function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/** CSV download */
export function downloadCSV(filename, rows, cols) {
  const lines = [cols.join(',')];
  rows.forEach(r => {
    lines.push(cols.map(c => `"${String(r[c] ?? '').replace(/"/g,'""')}"`).join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
