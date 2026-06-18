
/* ═══════════════════════════ STATE ═══════════════════════════════════════ */
var D = null;
var CHARTS = {};
var ACTIVE = null, FILTERED = [], SORT_COL = null, SORT_DIR = 'asc', PAGE = 1, PAGE_SZ = 25;
var DEPT_F = [], DEPT_P = 1;
var CL_F   = [], CL_P   = 1;
var F_FROM = '', F_TO = '', F_CITY = '', F_QD = '';
var FD = {};

var PMETA = {
  home:     {t:'Overview',             s:'Case Management Dashboard'},
  analytics:{t:'Case Analytics',       s:'Comparison & trend analysis'},
  cleared:  {t:'Cleared Analysis',     s:'PSU Remarks breakdown for cleared cases'},
  dept:     {t:'Dept Hold Analytics',  s:'1st & 2nd hold reason breakdown'},
  tatpage:  {t:'TAT Analysis',         s:'Employee vs Department turnaround time'},
  workflow: {t:'Workflow Time',        s:'24-hour case assignment pattern'},
  tpc:      {t:'TPC City Share',       s:'City-wise discrepancy distribution'},
  fifi: { t:'FIFI Analysis', s:'Resolved & Arranged by FIFI — Hold Reason Breakdown' },
};

/* Priority column order for tables — EMPLOYEE_TAT and HOLD_TAT included */
var PCOLS = [
  'S.NO','SNO',
  'CASE ASSIGN DATE AND TIME',
  'CASE ASSIGNED TO',
  'AUTHORIZED BY',
  'BUSINESS TYPE',
  'TPC',
  'TYPE',
  'UBL CUSTOMER NAME & ADDRESS',
  'SYSTEM CASE ID',
  'UBL TRADE OPERATIONS REFERENCE NO',
  'SAME DAY DUPLICATION',
  'CURR',
  'DOCUMENT/ TRANSACTION AMOUNT',
  'INITIAL ASSESSMENT (HIT / CLEARED)',
  'HIT DETAILS',
  '1ST HOLD REASON','1ST HOLD TIME',
  '2ND HOLD REASON','2ND HOLD TIME',
  'PSU REMARKS','PSU REMARKS TIME',
  'EMPLOYEE_TAT','HOLD_TAT','TAT_SCENARIO',
  'TAT'
];

var LBL = {
  total:'All Cases',cleared:'Cleared',hold:'Hold',closed:'Closed',
  cl_issued:'CL Issued Directly',fifi:'Resolved by FIFI',
  cl_cg:'CL After CG',cl_fifi_cg:'CL After FIFI/CG',cl_tpc:'CL After TPC',cl_tpc_cg:'CL After TPC/CG',
  hit:'HIT Cases',duplicate:'Duplicate Cases',
  tat30:'≤30 min',tat60:'≤60 min',tat60p:'>60 min',hold_flod: 'FLOD Cases',   // ← new
  hold_slod: 'SLOD Cases',
};

var COLORS = [
  'rgba(22, 163, 74, 0.3)', // replaced #C8102E
  '#1E5FA8',
  '#16A34A',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  'rgba(22, 163, 74, 0.3)', // replaced #E8293F
  '#B8860B',
  '#2563EB',
  'rgba(22, 163, 74, 0.3)', // replaced #9B0B21
  '#0891B2',
  '#EA580C',
  '#65A30D'
];


var FIFI_F = [], FIFI_P = 1;

function buildFifiPage(){
  if(!D) return;
  var fa = D.analytics.fifi_analytics;
  if(!fa){ document.getElementById('pg-fifi').innerHTML='<div class="empty-state">No FIFI data found</div>'; return; }

  document.getElementById('fifi-count-chip').textContent = fa.total + ' FIFI cases';

  // ── KPIs ──
  var t30pct  = fa.total ? (fa.tat_buckets['<=30 min'] /fa.total*100).toFixed(1)+'%' : '—';
  var t60ppct = fa.total ? (fa.tat_buckets['>60 min']  /fa.total*100).toFixed(1)+'%' : '—';
  document.getElementById('fifi-kpi-grid').innerHTML = [
    {icon:'fa-handshake',       label:'Total FIFI',        val:fa.total,                          color:'var(--navy)',   bg:'var(--navy-l)'},
    {icon:'fa-circle-check',    label:'Resolved by FIFI',  val:fa.type_dist['Resolved by FIFI']||0, color:'var(--green-d)', bg:'var(--green-l)'},
    {icon:'fa-clipboard-list',  label:'Arranged by FIFI',  val:fa.type_dist['Arranged by FIFI']||0, color:'var(--blue-d)',  bg:'var(--blue-l)'},
    {icon:'fa-stopwatch',       label:'Avg TAT',           val:fa.avg_tat+' min',                 color:'var(--amber-d)','bg':'var(--amber-l)'},
    {icon:'fa-bolt',            label:'≤ 30 min',          val:fa.tat_buckets['<=30 min'],        color:'var(--teal-d)', bg:'var(--teal-l)'},
    {icon:'fa-triangle-exclamation', label:'> 60 min',     val:fa.tat_buckets['>60 min'],         color:'var(--red)',    bg:'var(--red-lt)'},
  ].map(function(k){
    return '<div class="kpi" style="--kc:'+k.color+';--kb:'+k.bg+';--kt:'+k.color+';cursor:default">'
      +'<div class="kpi-top"><div class="kpi-icon" style="background:'+k.bg+'"><i class="fa-solid '+k.icon+'"></i></div></div>'
      +'<div class="kpi-label">'+k.label+'</div>'
      +'<div class="kpi-val">'+k.val+'</div></div>';
  }).join('');

  // ── Monthly chart ──
  dch('chart-fifi-monthly');
  var ml=fa.monthly.map(function(m){ return m.ts; });
  var mr=fa.monthly.map(function(m){ return m.resolved; });
  var ma=fa.monthly.map(function(m){ return m.arranged; });
  CHARTS['chart-fifi-monthly'] = new Chart(document.getElementById('chart-fifi-monthly'),{
    type:'bar',
    data:{labels:ml,datasets:[
      {label:'Resolved',data:mr,backgroundColor:'rgba(0,58,143,.8)',borderRadius:4},
      {label:'Arranged',data:ma,backgroundColor:'rgba(30,95,168,.6)',borderRadius:4},
    ]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:10,color:'#5A6280'}}},
      scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#9AA0B8'}},
              y:{grid:{color:'#E2E5EE'},ticks:{font:{size:11},color:'#9AA0B8'},grace: '15%'}}}
  });

  // ── Type doughnut ──
  dch('chart-fifi-type');
  CHARTS['chart-fifi-type'] = new Chart(document.getElementById('chart-fifi-type'),{
    type:'doughnut',
    data:{labels:Object.keys(fa.type_dist),datasets:[{data:Object.values(fa.type_dist),
      backgroundColor:['#003A8F','#1E5FA8'],borderWidth:2,borderColor:'#fff',hoverOffset:6}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:'55%',
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:10,color:'#5A6280'}}}}
  });

  // ── TAT chart ──
  dch('chart-fifi-tat');
  CHARTS['chart-fifi-tat'] = new Chart(document.getElementById('chart-fifi-tat'),{
    type:'bar',
    data:{labels:Object.keys(fa.tat_buckets),datasets:[{
      data:Object.values(fa.tat_buckets),
      backgroundColor:['rgba(22,163,74,.8)','rgba(217,119,6,.8)','rgba(200,16,46,.8)'],
      borderRadius:5,borderSkipped:false}]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false}},
      scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#9AA0B8'}},
              y:{grid:{color:'#E2E5EE'},ticks:{font:{size:11},color:'#9AA0B8'},grace: '15%'}}}
  });

  // ── City chart ──
  dch('chart-fifi-city');
  var cities=Object.keys(fa.city_dist).slice(0,8);
  var cityVals=cities.map(function(c){return fa.city_dist[c];});
  CHARTS['chart-fifi-city'] = new Chart(document.getElementById('chart-fifi-city'),{
    type:'bar',
    data:{labels:cities,datasets:[{data:cityVals,backgroundColor:'rgba(13,148,136,.8)',borderRadius:4,borderSkipped:false}]},
    options:{responsive:true,maintainAspectRatio:false,indexAxis:'y',
      plugins:{legend:{display:false}},
      scales:{x:{grid:{color:'#E2E5EE'},ticks:{font:{size:10},color:'#9AA0B8'}},
              y:{grid:{display:false},ticks:{font:{size:10},color:'#5A6280'},grace: '15%'}}}
  });

  // ── Hold1 horizontal bar chart ──
  dch('chart-fifi-hold1');
  var h1keys = Object.keys(fa.hold1_dist).slice(0,12);
  var h1vals = h1keys.map(function(k){return fa.hold1_dist[k];});
  CHARTS['chart-fifi-hold1'] = new Chart(document.getElementById('chart-fifi-hold1'),{
    type:'bar',
    data:{labels:h1keys,datasets:[{data:h1vals,backgroundColor:'rgba(0,58,143,.75)',borderRadius:4,borderSkipped:false}]},
    options:{responsive:true,maintainAspectRatio:false,indexAxis:'y',
      plugins:{legend:{display:false},datalabels:{anchor:'end',align:'end',font:{weight:'700',size:10},color:'#5A6280',
        formatter:function(v){return v;}}},
      scales:{x:{grid:{color:'#E2E5EE'},ticks:{font:{size:10},color:'#9AA0B8'}},
              y:{grid:{display:false},ticks:{font:{size:10},color:'#5A6280'},grace: '15%'}}}
  });

  // ── Employee bars ──
  var empMax = Math.max.apply(null, Object.values(fa.emp_dist)) || 1;
  var empHtml = Object.keys(fa.emp_dist).slice(0,10).map(function(e){
    var v=fa.emp_dist[e], pct=(v/empMax*100).toFixed(1);
    return '<div class="dbar-row"><span class="dbar-lbl">'+esc(e)+'</span>'
      +'<div class="dbar-track"><div class="dbar-fill" style="width:'+pct+'%"><span class="dbar-cnt">'+v+'</span></div></div>'
      +'<span class="dbar-pct">'+(fa.total?(v/fa.total*100).toFixed(1):'0')+'%</span></div>';
  }).join('');
  document.getElementById('fifi-emp-bars').innerHTML = empHtml || '<div class="empty-state">No employee data</div>';

  // ── Hold1 bars ──
  var h1Max = Math.max.apply(null, Object.values(fa.hold1_dist)) || 1;
  var h1Html = Object.keys(fa.hold1_dist).slice(0,10).map(function(k){
    var v=fa.hold1_dist[k], pct=(v/h1Max*100).toFixed(1);
    var short = k.length>28?k.slice(0,28)+'…':k;
    return '<div class="dbar-row"><span class="dbar-lbl" title="'+esc(k)+'">'+esc(short)+'</span>'
      +'<div class="dbar-track"><div class="dbar-fill blue" style="width:'+pct+'%"><span class="dbar-cnt">'+v+'</span></div></div>'
      +'<span class="dbar-pct">'+(fa.total?(v/fa.total*100).toFixed(1):'0')+'%</span></div>';
  }).join('');
  document.getElementById('fifi-hold1-bars').innerHTML = h1Html || '<div class="empty-state">No hold reason data</div>';

  // ── Table ──
  FIFI_F = FD.fifi || [];
  FIFI_P = 1;
  renderFifiTable();
}

function fifiSearch(){
  var q = document.getElementById('fifi-search').value.toLowerCase();
  FIFI_F = q ? (FD.fifi||[]).filter(function(r){
    return D.columns.some(function(c){ return (r[c]||'').toString().toLowerCase().indexOf(q)!==-1; });
  }) : (FD.fifi||[]);
  FIFI_P = 1;
  renderFifiTable();
}

function renderFifiTable(){
  var cols = getSortedCols(D.columns);
  var total = FIFI_F.length;
  var pages = Math.max(1, Math.ceil(total/PAGE_SZ));
  if(FIFI_P > pages) FIFI_P = pages;
  var paged = FIFI_F.slice((FIFI_P-1)*PAGE_SZ, FIFI_P*PAGE_SZ);

  document.getElementById('fifi-tbl-sub').textContent = total+' FIFI records';
  var hh = '<tr><th>#</th>';
  cols.forEach(function(c){ hh += '<th title="'+ea(c)+'">'+esc(c)+'</th>'; });
  hh += '</tr>';
  document.getElementById('fifi-tbl-head').innerHTML = hh;

  var bh = '';
  if(!paged.length){
    bh = '<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No FIFI records</td></tr>';
  } else {
    paged.forEach(function(r,i){
      bh += '<tr><td class="row-num">'+((FIFI_P-1)*PAGE_SZ+i+1)+'</td>';
      cols.forEach(function(c){
        var v = (r[c]||'').toString();
        if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT') bh += '<td style="font-weight:700;color:var(--blue-d)">'+esc(v)+'</td>';
        else if(c==='TAT_SCENARIO') bh += '<td>'+mkScenarioBadge(v)+'</td>';
        else bh += '<td title="'+ea(v)+'">'+esc(v)+'</td>';
      });
      bh += '</tr>';
    });
  }
  document.getElementById('fifi-tbl-body').innerHTML = bh;
  document.getElementById('fifi-tbl-pg').innerHTML = pages>1 ? mkPg(FIFI_P,pages,'fifiGoPage') : '';
}

function fifiGoPage(p){ FIFI_P=p; renderFifiTable(); }

function exportFifiCSV(){
  var cols = getSortedCols(D.columns);
  var lines = [cols.join(',')];
  FIFI_F.forEach(function(r){
    lines.push(cols.map(function(c){ return '"'+(r[c]||'').toString().replace(/"/g,'""')+'"'; }).join(','));
  });
  dlCsv('FIFI_Cases.csv', lines.join('\n'));
}

//directly cleared tat
function getTatMinutes(r){
  // Try tat_col from D first, then common field names
  var raw = '';
  if(window.D && D.tat_col && r[D.tat_col] !== undefined){
    raw = r[D.tat_col];
  } else {
    raw = r['TAT'] || r['tat'] || r['_tat_raw'] || '';
  }

  if(raw === null || raw === undefined || raw === '') return null;

  if(typeof raw === 'number') return raw;

  var s = String(raw).trim();
  if(!s || s.toLowerCase() === 'nan') return null;

  // HH:MM or HH:MM:SS
  if(s.indexOf(':') > -1){
    var p = s.split(':');
    return (parseInt(p[0]||0) * 60) + parseInt(p[1]||0);
  }

  var n = parseFloat(s);
  return isNaN(n) ? null : n;
}


function drillClIssuedTAT(){

  var src = FD.cl_issued || [];

  var t15 = src.filter(function(r){
    return getTatMinutes(r) <= 15;
  });

  var t30 = src.filter(function(r){
    var t = getTatMinutes(r);
    return t > 15 && t <= 30;
  });

  var t60 = src.filter(function(r){
    var t = getTatMinutes(r);
    return t > 30 && t <= 60;
  });

  var t60p = src.filter(function(r){
    return getTatMinutes(r) > 60;
  });

  DRILL.path = [
    {lbl:'CL Issued Non Discrepant', render: drillClIssuedTAT}
  ];

  renderBreadcrumb();

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
      +'<div>'
        +'<div class="sec-title" style="font-size:15px">CL Issued for Non Discrepant— TAT</div>'
        +'<div class="sec-sub">'+src.length+' total cleared cases</div>'
      +'</div>'
    +'</div>'

    +'<div class="kpi-grid">'

    +buildTatCard('<span id="nicon"><i class="fa-solid fa-bolt"></i></span>', '≤ 15 Min', t15.length, src.length, 'var(--green)', 'rgba(22,163,74,.15)', 'tat15')

    +buildTatCard('<span id="nicon"><i class="fa-regular fa-clock"></i></span>', '16–30 Min', t30.length, src.length, 'var(--teal)', 'rgba(13,148,136,.15)', 'tat30')

    +buildTatCard('<span id="nicon"><i class="fa-solid fa-clock"></i></span>', '31–60 Min', t60.length, src.length, 'var(--amber)', 'rgba(217,119,6,.15)', 'tat60')

    +buildTatCard('<span id="nicon"><i class="fa-solid fa-triangle-exclamation"></i></span>', '> 60 Min', t60p.length, src.length, 'var(--red)', 'rgba(239,68,68,.15)', 'tat60p')
    
    +'</div>';

  document.getElementById('cascade-body').innerHTML = html;

  document.getElementById('cascade-panel').style.display = 'block';

  window.CL_TAT_ROWS = {
    tat15: t15,
    tat30: t30,
    tat60: t60,
    tat60p: t60p
  };

  setTimeout(function(){
    document.getElementById('cascade-panel')
      .scrollIntoView({behavior:'smooth',block:'start'});
  },60);
}


function buildTatCard(icon,label,count,total,color,bg,key){

  return (
    '<div class="kpi" onclick="openTatTable(\''+key+'\')" '
    +'style="--kc:'+color+';--kg:'+bg+';cursor:pointer">'

      +'<div class="kpi-top">'
        +'<div class="kpi-icon">'+icon+'</div>'

        +'<span class="kpi-delta" style="color:'+color+'">'
          +(total ? ((count/total)*100).toFixed(1)+'%' : '—')
        +'</span>'

      +'</div>'

      +'<div class="kpi-label">'+label+'</div>'
      +'<div class="kpi-val">'+count+'</div>'

    +'</div>'
  );
}


// function openTatTable(key){

//   var rows = (window.CL_TAT_ROWS || {})[key] || [];

//   ACTIVE_ROWS = rows;

//   renderTable(rows);

//   setTimeout(function(){

//     document.getElementById('detail-panel')
//       .scrollIntoView({behavior:'smooth',block:'start'});

//   },60);
// }

// ── Replace openTatTable with this ──────────────────────────────────────
function openTatTable(key){
  var rows = (window.CL_TAT_ROWS || {})[key] || [];

  // Store under a dynamic key so the existing detail panel can read it
  var fdKey = 'cl_tat_' + key;
  FD[fdKey] = rows;

  // Label map
  var labelMap = {
    tat15:  'CL Issued Directly · ≤ 15 min',
    tat30:  'CL Issued Directly · 16–30 min',
    tat60:  'CL Issued Directly · 31–60 min',
    tat60p: 'CL Issued Directly · > 60 min',
  };

  // Deactivate any active KPI
  KPI_KEYS.forEach(function(k){
    var el = document.getElementById('kpi-' + k);
    if(el) el.classList.remove('active');
  });

  // Set ACTIVE so applyRender reads the right dataset
  ACTIVE     = fdKey;
  SORT_COL   = null;
  SORT_DIR   = 'asc';
  PAGE       = 1;

  // Set the panel title
  document.getElementById('detail-title').textContent = labelMap[key] || key;
  document.getElementById('detail-sub').textContent   = '';

  // Clear search
  var si = document.getElementById('search-input');
  if(si) si.value = '';

  // Show the panel
  var panel = document.getElementById('detail-panel');
  panel.classList.remove('show');
  setTimeout(function(){ panel.classList.add('show'); }, 10);

  // Render rows through the existing pipeline
  applyRender();

  // Scroll to it
  setTimeout(function(){
    panel.scrollIntoView({ behavior:'smooth', block:'start' });
  }, 80);
}





// cascade drill state
var DRILL = {
  level: 0,      // 0=hidden, 1=disc/nondisc, 2=fifi, 3=tat, 4=table
  path:  [],     // breadcrumb
  rows:  [],     // current table rows
  page:  1
};


function isNonDisc(r){

  var h1 = String(r[D.hold1_col] || '').trim().toUpperCase();
  var psu = String(r[D.psu_col] || '').trim().toUpperCase();

  var validH1 = [
    'VT AWAITED',
    'FMV THROUGH GD',
    ''
  ];

  var validPSU = [
    'CL ISSUED DIRECTLY',
    'CL ISSUED AFTER TPC/CG',
    'CL ISSUED AFTER CG',
    ''
  ];

  return validH1.includes(h1) && validPSU.includes(psu);
}

function isDisc(r){

  var h1 = String(r[D.hold1_col] || '').trim().toUpperCase();
  var psu = String(r[D.psu_col] || '').trim().toUpperCase();

  var validH1 = [
    'EKYC UPDATED REQUIRED/ EXPIRED',
    'CBS DATA NOT FETCHED IN ACCUITY',
    'TRANX DOC MISSING',
    'EKYC/ FMV NOT ATTACHED',
    'MULTIPLE DOCUMENTS REQUIRED',
    'BH APPROVAL REQUIRED',
    'THRESHOLD NOT CONFIRMED',
    'FMV APPROVAL / INAPPROPRIATE',
    'KYCQA DISCREPANT',
    'MANUAL INPUT',
    'VT INQUIRY RESPONSE AWAITED FROM TPC',
    'VESSEL TRACKING TEAM INQUIRY AWAITED',
    'ADVISORY ARRANGED BY PSU',
    'INQUIRY TO TPC',
    'BL PROCESSING BY FIFI',
  ];

  var validPSU = [
    'CL ISSUED AFTER TPC',
    'RESOLVED BY FIFI',
    'CL ISSUED AFTER TPC/CG',
    'CL ISSUED AFTER CG',
    ''
  ];

  return validH1.includes(h1) && validPSU.includes(psu);
}

function getTatMins(r){
  if(!D.tat_col) return null;
  var v = parseFloat(r[D.tat_col]||'');
  return isNaN(v) ? null : v;
}

/* ── Cascade drill renderer ── */
function closeCascade(){
  document.getElementById('cascade-panel').style.display = 'none';
  DRILL = {level:0, path:[], rows:[], page:1};
  // deactivate total kpi
  var el = document.getElementById('kpi-total');
  if(el) el.classList.remove('active');
}

function renderBreadcrumb(){
  var bc = document.getElementById('cascade-bc');
  if(!bc) return;
  var html = '';
  DRILL.path.forEach(function(p, i){
    var isLast = i === DRILL.path.length - 1;
    html += isLast
      ? '<span style="color:var(--text);font-weight:700">'+esc(p.lbl)+'</span>'
      : '<span style="color:var(--red);cursor:pointer;font-weight:600" onclick="drillBack('+i+')">'+esc(p.lbl)+'</span>'
        + '<span style="color:var(--text3);margin:0 6px">›</span>';
  });
  bc.innerHTML = html;
}

function drillBack(idx){
  // restore state to that breadcrumb level and re-render
  var step = DRILL.path[idx];
  DRILL.path = DRILL.path.slice(0, idx+1);
  if(step.render) step.render();
}

/* ════════════════════════════════════════════════════════════
   CLASSIFICATION — helpers
   ════════════════════════════════════════════════════════════ */
function getPSU(r)    { return String(r[D.psu_col]   || '').trim().toUpperCase(); }
function getHold1(r)  { return String(r[D.hold1_col]  || '').trim().toUpperCase(); }
function getHold2(r)  { return String(r[D.hold2_col]  || '').trim().toUpperCase(); }
function getAssess(r) { return String(r['INITIAL ASSESSMENT (HIT / CLEARED)'] || '').trim().toUpperCase(); }

/* ── Non-Discrepant ── */
function isDirectCase(r){
  return getPSU(r) === 'CL ISSUED DIRECTLY';
}

// PSU empty + Hold1 empty|VT AWAITED + Hold2 empty + NOT cancelled/duplicate
function isPureWaitingCase(r){
  var psu    = getPSU(r);
  var hold1  = getHold1(r);
  var hold2  = getHold2(r);
  var assess = getAssess(r);
  var isCancelledOrDup = assess.includes('CANCEL') || assess.includes('DUPLICATE');
  return psu   === ''
      && (hold1 === '' || hold1 === 'VT AWAITED' || hold1 === 'FMV THROUGH GD')  // ← added
      && hold2  === ''
      && !isCancelledOrDup;
}

function isNonDisc(r){
  return isDirectCase(r) || isPureWaitingCase(r);
}
function isDisc(r){ return !isNonDisc(r); }

/* ── Discrepant: existing PSU-based ── */
function isFifiCase(r)    { var p = getPSU(r); return p.includes('RESOLVED BY FIFI') || p.includes('ARRANGED BY FIFI'); }
function isAfterFifiCG(r) { return getPSU(r) === 'CL ISSUED AFTER FIFI/CG'; }
function isAfterTPC(r)    { return getPSU(r) === 'CL ISSUED AFTER TPC';     }
function isAfterTPC_CG(r) { return getPSU(r) === 'CL ISSUED AFTER TPC/CG';  }
function isAfterCGDisc(r) { return getPSU(r) === 'CL ISSUED AFTER CG';      }

/* ── Discrepant: Hold sub-types ── */
// Compliance takes priority — Hold2 has COMPLIANCE APPROVAL + PSU empty
function isComplianceHold(r){
  return getPSU(r) === ''
      && getHold2(r).includes('COMPLIANCE APPROVAL');
}
// TPC Hold — Hold1 real value + Hold2 empty + PSU empty
function isTPCHold(r){
  var hold1 = getHold1(r);
  return getPSU(r) === ''
      && hold1 !== ''
      && hold1 !== 'VT AWAITED' 
      && !getHold2(r).includes('COMPLIANCE APPROVAL');
}
function isDiscHold(r){ return isComplianceHold(r) || isTPCHold(r); }

/* ── Discrepant: Cancelled / Duplicate ── */
function isCancelledOrDupCase(r){
  var assess = getAssess(r);
  var psu    = getPSU(r);
  var hold1  = getHold1(r);
  var hold2  = getHold2(r);
  return (assess.includes('CANCEL') || assess.includes('DUPLICATE'))
      && psu   === ''
      && hold1 === ''
      && hold2 === '';
}


/* ════════════════════════════════════════════════════════════
   SHARED TAT HELPER
   ════════════════════════════════════════════════════════════ */
function addTAT(rows){
  rows.forEach(function(r){
    var tat  = String(r.EMPLOYEE_TAT || '');
    var mins = 0;
    var h = tat.match(/(\d+)h/);
    var m = tat.match(/(\d+)m/);
    if(h) mins += parseInt(h[1]) * 60;
    if(m) mins += parseInt(m[1]);
    r.CASE_TAT_MINS = mins;
  });
  return rows;
}


/* ════════════════════════════════════════════════════════════
   LEVEL 1 — drillTotal
   ════════════════════════════════════════════════════════════ */
function drillTotal(){
  var src         = FD.total || [];
  var discRows    = src.filter(isDisc);
  var nonDiscRows = src.filter(isNonDisc);

  DRILL.path = [{lbl:'Total Received', render: drillTotal}];
  renderBreadcrumb();

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
    +'<div><div class="sec-title" style="font-size:15px">Total Case Breakdown</div>'
    +'<div class="sec-sub">'+src.length+' total cases · click a card to drill further</div></div>'
    +'</div>'
    +'<div class="kpi-grid">'
    +'<div class="kpi" onclick="drillDiscrepant()" '
    +'style="--kc:var(--red);--kb:var(--red-lt);--kt:var(--red);--kg:var(--red-15);cursor:pointer">'
    +'<div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>'
    +'<span class="kpi-delta" style="color:var(--red)">'
    +(src.length ? (discRows.length/src.length*100).toFixed(1)+'%' : '—')+'</span></div>'
    +'<div class="kpi-label">Discrepant Cases</div>'
    +'<div class="kpi-val">'+discRows.length+'</div>'
    +'<div style="font-size:11px;color:var(--text3);margin-top:4px">FIFI · TPC · CG · Hold · Cancelled</div>'
    +'</div>'
    +'<div class="kpi" onclick="drillNonDiscrepant()" '
    +'style="--kc:var(--green);--kb:var(--green-l);--kt:var(--green-d);--kg:rgba(22,163,74,.15);cursor:pointer">'
    +'<div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-check"></i></div>'
    +'<span class="kpi-delta" style="color:var(--green-d)">'
    +(src.length ? (nonDiscRows.length/src.length*100).toFixed(1)+'%' : '—')+'</span></div>'
    +'<div class="kpi-label">Non-Discrepant Cases</div>'
    +'<div class="kpi-val">'+nonDiscRows.length+'</div>'
    +'<div style="font-size:11px;color:var(--text3);margin-top:4px">CL Direct · VT Awaited</div>'
    +'</div>'
    +'</div>';

  document.getElementById('cascade-body').innerHTML = html;
  document.getElementById('cascade-panel').style.display = 'block';
  setTimeout(function(){
    document.getElementById('cascade-panel').scrollIntoView({behavior:'smooth',block:'start'});
  }, 60);
}


/* ════════════════════════════════════════════════════════════
   LEVEL 2a — drillDiscrepant  (7 cards)
   ════════════════════════════════════════════════════════════ */
function drillDiscrepant(){
  var src      = FD.total || [];
  var discRows = src.filter(isDisc);

  var fifiRows       = discRows.filter(isFifiCase);
  var fifiCGRows     = discRows.filter(isAfterFifiCG);
  var tpcRows        = discRows.filter(isAfterTPC);
  var tpcCGRows      = discRows.filter(isAfterTPC_CG);
  var afterCGRows    = discRows.filter(isAfterCGDisc);
  var compHoldRows   = discRows.filter(isComplianceHold);
  var tpcHoldRows    = discRows.filter(isTPCHold);
  var totalHoldCount = compHoldRows.length + tpcHoldRows.length;
  var cancelRows     = discRows.filter(isCancelledOrDupCase);

  DRILL.path = [
    {lbl:'Total Received',                    render: drillTotal},
    {lbl:'Discrepant ('+discRows.length+')',   render: drillDiscrepant}
  ];
  renderBreadcrumb();

  function pct(n){ return discRows.length ? (n/discRows.length*100).toFixed(1)+'%' : '—'; }

  function discCard(icon, label, count, pctVal, color, colorLt, onclick){
    return '<div class="kpi" onclick="'+onclick+'" '
      +'style="--kc:'+color+';--kb:'+colorLt+';--kt:'+color+';cursor:pointer">'
      +'<div class="kpi-top"><div class="kpi-icon"><i class="'+icon+'"></i></div>'
      +'<span class="kpi-delta" style="color:'+color+'">'+pctVal+'</span></div>'
      +'<div class="kpi-label">'+label+'</div>'
      +'<div class="kpi-val">'+count+'</div>'
      +'</div>';
  }

  // Hold card — shows sub-counts, click opens drillHoldBreakdown
  var holdCard =
    '<div class="kpi" onclick="drillHoldBreakdown()" '
    +'style="--kc:var(--orange);--kb:rgba(234,88,12,.15);--kt:var(--orange);cursor:pointer">'
    +'<div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-clock"></i></div>'
    +'<span class="kpi-delta" style="color:var(--orange)">'+pct(totalHoldCount)+'</span></div>'
    +'<div class="kpi-label">Discrepant Hold</div>'
    +'<div class="kpi-val">'+totalHoldCount+'</div>'
    +'<div style="font-size:11px;color:var(--text3);margin-top:4px">'
    +'TPC | Compliance: <strong>'+compHoldRows.length+'</strong>'
    +' &nbsp;·&nbsp; TPC no | Compliance no: <strong>'+tpcHoldRows.length+'</strong>'
    +'</div>'
    +'</div>';

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
    +'<div><div class="sec-title" style="font-size:15px">Discrepant Cases</div>'
    +'<div class="sec-sub">'+discRows.length+' discrepant · click a card to view detail</div></div>'
    +'</div>'
    +'<div class="kpi-grid">'
    + discCard('fa-solid fa-handshake',         'Resolved by FIFI',           fifiRows.length,    pct(fifiRows.length),    'var(--navy)',   'rgba(0,58,143,.15)',   'drillFifi()')
    + discCard('fa-solid fa-handshake-angle',   'CL Issued After FIFI/CG',    fifiCGRows.length,  pct(fifiCGRows.length),  'var(--blue)',   'rgba(30,95,168,.15)',  'drillFifiCGTable()')
    + discCard('fa-solid fa-rotate-left',       'CL Issued After TPC',        tpcRows.length,     pct(tpcRows.length),     'var(--amber)',  'rgba(217,119,6,.15)',  'drillAfterTPCTable()')
    + discCard('fa-solid fa-code-branch',       'CL Issued After TPC/CG',     tpcCGRows.length,   pct(tpcCGRows.length),   'var(--purple)', 'rgba(88,28,220,.15)', 'drillAfterTPCCGTable()')
    + discCard('fa-solid fa-building-columns',  'CL Issued After CG',         afterCGRows.length, pct(afterCGRows.length), 'var(--red)',    'var(--red-lt)',        'drillAfterCGDiscTable()')
    + holdCard
    + discCard('fa-solid fa-ban',               'Case Closed – Time Barred / Duplicate', cancelRows.length, pct(cancelRows.length), 'var(--slate)', 'rgba(100,116,139,.15)', 'drillCancelledTable()')
    +'</div>';

  document.getElementById('cascade-body').innerHTML = html;
}


/* ════════════════════════════════════════════════════════════
   LEVEL 3 — drillHoldBreakdown  (2 sub-cards)
   ════════════════════════════════════════════════════════════ */
function drillHoldBreakdown(){
  var src      = FD.total || [];
  var discRows = src.filter(isDisc);
  var compRows = discRows.filter(isComplianceHold);
  var tpcHoldRows = discRows.filter(isTPCHold);

  // ← fix: always build a full path so breadcrumb never errors
  DRILL.path = [
    {lbl:'Total Received',                   render: drillTotal},
    {lbl:'Discrepant ('+discRows.length+')', render: drillDiscrepant},
    {lbl:'Discrepant Hold ('+(compRows.length + tpcHoldRows.length)+')', render: drillHoldBreakdown}
  ];

  renderBreadcrumb();

  var total = compRows.length + tpcHoldRows.length;

  function holdSubCard(icon, label, count, color, colorLt, onclick){
    var pct = total ? (count/total*100).toFixed(1)+'%' : '—';
    return '<div class="kpi" onclick="'+onclick+'" '
      +'style="--kc:'+color+';--kb:'+colorLt+';--kt:'+color+';cursor:pointer">'
      +'<div class="kpi-top"><div class="kpi-icon"><i class="'+icon+'"></i></div>'
      +'<span class="kpi-delta" style="color:'+color+'">'+pct+'</span></div>'
      +'<div class="kpi-label">'+label+'</div>'
      +'<div class="kpi-val">'+count+'</div>'
      +'</div>';
  }

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
    +'<div><div class="sec-title" style="font-size:15px">Discrepant Hold Breakdown</div>'
    +'<div class="sec-sub">'+total+' hold cases · click a card to view records</div></div>'
    +'</div>'
    +'<div class="kpi-grid">'
    + holdSubCard(
        'fa-solid fa-building-columns',
        'TPC Hold Cases',
        compRows.length,
        'var(--blue)', 'rgba(30,95,168,.15)',
        'drillComplianceHoldTable()'
      )
    + holdSubCard(
        'fa-solid fa-clock',
        'Compliance Hold Cases',
        tpcHoldRows.length,
        'var(--amber)', 'rgba(217,119,6,.15)',
        'drillTPCHoldTable()'
      )
    +'</div>';

  // ← fix: always force the panel visible regardless of how it was opened
  var panel = document.getElementById('cascade-panel');
  var body  = document.getElementById('cascade-body');

  body.innerHTML = html;
  panel.style.display = 'block';

  setTimeout(function(){
    panel.scrollIntoView({behavior:'smooth', block:'start'});
  }, 60);
}

/* ════════════════════════════════════════════════════════════
   LEVEL 2b — drillNonDiscrepant  (2 cards only)
   ════════════════════════════════════════════════════════════ */
function drillNonDiscrepant(){
  var src         = FD.total || [];
  var nonDiscRows = src.filter(isNonDisc);
  var directRows  = nonDiscRows.filter(isDirectCase);
  var waitRows    = nonDiscRows.filter(isPureWaitingCase);

  DRILL.path = [
    {lbl:'Total Received',                          render: drillTotal},
    {lbl:'Non-Discrepant ('+nonDiscRows.length+')', render: drillNonDiscrepant}
  ];
  renderBreadcrumb();

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
    +'<div><div class="sec-title" style="font-size:15px">Non-Discrepant Cases</div>'
    +'<div class="sec-sub">'+nonDiscRows.length+' non-discrepant cases</div></div>'
    +'</div>'
    +'<div class="kpi-grid">'
    + buildNonDiscCard(
        '<i class="fa-solid fa-circle-check"></i>',
        'No Anomalies Found',
        directRows.length,
        nonDiscRows.length,
        'var(--green)', 'rgba(22,163,74,.15)',
        'drillDirectTable'
      )
    + buildNonDiscCard(
        '<i class="fa-solid fa-hourglass-half"></i>',
        'VT Awaited / Pending',
        waitRows.length,
        nonDiscRows.length,
        'var(--amber)', 'rgba(217,119,6,.15)',
        'drillPureWaitingTable'
      )
    +'</div>';

  document.getElementById('cascade-body').innerHTML = html;
}


/* ════════════════════════════════════════════════════════════
   DRILL TABLE FUNCTIONS
   ════════════════════════════════════════════════════════════ */

// Discrepant Hold — Compliance (TPC | Compliance)
function drillComplianceHoldTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isDisc(r) && isComplianceHold(r); })
  );
  openCustomTable('TPC | Compliance Hold Cases (' + rows.length + ')', rows);
}

// Discrepant Hold — TPC only (TPC no | Compliance no)
function drillTPCHoldTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isDisc(r) && isTPCHold(r); })
  );
  openCustomTable('TPC no | Compliance no Hold Cases (' + rows.length + ')', rows);
}

// Case Closed — Cancelled / Duplicate
function drillCancelledTable(){
  var rows = addTAT(
    (FD.total || []).filter(isCancelledOrDupCase)
  );
  openCustomTable('Case Closed – Time Barred / Duplicate (' + rows.length + ')', rows);
}

function drillFifiCGTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isDisc(r) && isAfterFifiCG(r); })
  );
  openCustomTable('CL Issued After FIFI/CG (' + rows.length + ')', rows);
}

function drillAfterTPCTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isDisc(r) && isAfterTPC(r); })
  );
  openCustomTable('CL Issued After TPC (' + rows.length + ')', rows);
}

function drillAfterTPCCGTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isDisc(r) && isAfterTPC_CG(r); })
  );
  openCustomTable('CL Issued After TPC/CG (' + rows.length + ')', rows);
}

function drillAfterCGDiscTable(){
  var rows = addTAT(
    (FD.total || []).filter(function(r){ return isAfterCGDisc(r); })
  );
  openCustomTable('CL Issued After CG – Discrepant (' + rows.length + ')', rows);
}

function drillDirectTable(){
  var rows = addTAT(
    (FD.total || []).filter(isDirectCase)
  );
  openCustomTable('No Anomalies Found – Direct Cases (' + rows.length + ')', rows);
}

function drillPureWaitingTable(){
  var rows = addTAT(
    (FD.total || []).filter(isPureWaitingCase)
  );
  openCustomTable('VT Awaited / Pending Cases (' + rows.length + ')', rows);
}


/* ════════════════════════════════════════════════════════════
   buildFDSlices — updated
   ════════════════════════════════════════════════════════════ */
function buildFDSlices(){
  var src = FD.total || [];

  FD.disc_fifi       = src.filter(function(r){ return isDisc(r) && isFifiCase(r);          });
  FD.disc_fifi_cg    = src.filter(function(r){ return isDisc(r) && isAfterFifiCG(r);       });
  FD.disc_after_tpc  = src.filter(function(r){ return isDisc(r) && isAfterTPC(r);          });
  FD.disc_tpc_cg     = src.filter(function(r){ return isDisc(r) && isAfterTPC_CG(r);       });
  FD.disc_after_cg   = src.filter(function(r){ return isAfterCGDisc(r);                    });
  FD.disc_comp_hold  = src.filter(function(r){ return isDisc(r) && isComplianceHold(r);    });
  FD.disc_tpc_hold   = src.filter(function(r){ return isDisc(r) && isTPCHold(r);           });
  FD.disc_cancelled  = src.filter(isCancelledOrDupCase);

  FD.nd_direct       = src.filter(isDirectCase);
  FD.nd_waiting      = src.filter(isPureWaitingCase);
}

function openCustomTable(title, rows){

  ACTIVE = 'custom_dynamic';

  FD.custom_dynamic = rows;

  FILTERED = rows;

  SORT_COL = null;
  SORT_DIR = 'asc';
  PAGE = 1;

  document.getElementById('detail-title').textContent = title;

  applyRender();

  var panel = document.getElementById('detail-panel');

  panel.classList.add('show');

  setTimeout(function(){
    panel.scrollIntoView({
      behavior:'smooth',
      block:'start'
    });
  },60);
}

// function drillFifiTable(){

//   var rows = (FD.total || []).filter(function(r){

//     var psu = String(r[D.psu_col] || '')
//       .trim()
//       .toUpperCase();

//     return psu.includes('RESOLVED BY FIFI');
//   });

//   rows.forEach(function(r){

//     var tat = String(r.EMPLOYEE_TAT || '');

//     var mins = 0;

//     var h = tat.match(/(\d+)h/);
//     var m = tat.match(/(\d+)m/);

//     if(h) mins += parseInt(h[1]) * 60;
//     if(m) mins += parseInt(m[1]);

//     r.CASE_TAT_MINS = mins;
//   });

//   openCustomTable('Resolved by FIFI Cases', rows);
// }

function drillFifiTable(){

  var allowedFifiReasons = [
    'ADVISORY ARRANGED BY PSU',
    'VESSEL TRACKING TEAM INQUIRY AWAITED',
    'INQUIRY TO TPC',
    'BL PROCESSING BY FIFI',
    ''
  ];

  var rows = (FD.total || []).filter(function(r){

    var psu = String(r[D.psu_col] || '')
      .trim()
      .toUpperCase();

    var hold1 = String(r[D.hold1_col] || '')
      .trim()
      .toUpperCase();

    return (
      isNonDisc(r) &&
      psu.includes('RESOLVED BY FIFI') &&
      allowedFifiReasons.includes(hold1)
    );
  });

  rows.forEach(function(r){

    var tat = String(r.EMPLOYEE_TAT || '');

    var mins = 0;

    var h = tat.match(/(\d+)h/);
    var m = tat.match(/(\d+)m/);

    if(h) mins += parseInt(h[1]) * 60;
    if(m) mins += parseInt(m[1]);

    r.CASE_TAT_MINS = mins;
  });

  openCustomTable(
    'Resolved by FIFI - Non Discrepant Cases (' + rows.length + ')',
    rows
  );
}

function drillDirectTable(){

  var rows = (FD.total || []).filter(function(r){

    var psu = String(r[D.psu_col] || '')
      .trim()
      .toUpperCase();

    return psu.includes('CL ISSUED DIRECTLY');
  });

  rows.forEach(function(r){

    var tat = String(r.EMPLOYEE_TAT || '');

    var mins = 0;

    var h = tat.match(/(\d+)h/);
    var m = tat.match(/(\d+)m/);

    if(h) mins += parseInt(h[1]) * 60;
    if(m) mins += parseInt(m[1]);

    r.CASE_TAT_MINS = mins;
  });

  openCustomTable('Directly Cleared Cases', rows);
}

var DISC_HOLD_EXCLUDED_H1 = ['', 'VT AWAITED'];

function isDiscHoldCase(r){
  var psu   = getPSU(r);
  var hold1 = getHold1(r);
  var hold2 = getHold2(r);

  return psu   === ''
      && !DISC_HOLD_EXCLUDED_H1.includes(hold1)          // Hold1 has a real reason
      && (hold2 === '' || hold2.includes('COMPLIANCE APPROVAL')); // Hold2 empty or compliance
}

function drillComplianceTable(){
  var rows = (FD.total || []).filter(function(r){
    return isComplianceCase(r);   // already implies isNonDisc
  });
  // ... rest stays same
  openCustomTable('Compliance Cleared Cases (' + rows.length + ')', rows);
}

function drillNonDescHoldTable(){

  var allowedFifiReasons = [
    'VT AWAITED',
    'COMPLIANCE APPROVAL',
    ''
  ];

  var rows = (FD.total || []).filter(function(r){

    var psu = String(r[D.psu_col] || '')
      .trim()
      .toUpperCase();

    var hold1 = String(r[D.hold1_col] || '')
      .trim()
      .toUpperCase();

    var hold2 = String(r[D.hold2_col] || '').trim().toUpperCase();


    // BOTH conditions must match
    return (
      psu === '' &&
      allowedFifiReasons.includes(hold1) && allowedFifiReasons.includes(hold2)
    );
  });

  rows.forEach(function(r){

    var tat = String(r.EMPLOYEE_TAT || '');

    var mins = 0;

    var h = tat.match(/(\d+)h/);
    var m = tat.match(/(\d+)m/);

    if(h) mins += parseInt(h[1]) * 60;
    if(m) mins += parseInt(m[1]);

    r.CASE_TAT_MINS = mins;
  });

  openCustomTable(
    'Non Discrepant Hold Cases (' + rows.length + ')',
    rows
  );
}

function buildNonDiscCard(icon,label,count,total,color,shadow,click){

  return (
    '<div class="kpi" onclick="'+click+'()" '
    +'style="--kc:'+color+';--kg:'+shadow+';cursor:pointer">'

    +'<div class="kpi-top">'
    +'<div class="kpi-icon">'+icon+'</div>'

    +'<span class="kpi-delta" style="color:'+color+'">'
    +(total ? ((count/total)*100).toFixed(1)+'%' : '—')
    +'</span>'

    +'</div>'

    +'<div class="kpi-label">'+label+'</div>'

    +'<div class="kpi-val">'+count+'</div>'

    +'</div>'
  );
}


/* ── Level 3: FIFI → TAT 3 cards ── */
function drillFifi(){
  var src      = FD.total || [];
  var discRows = src.filter(function(r){ return isDisc(r); });
  var fifiRows = discRows.filter(function(r){
    var pv = D.psu_col ? String(r[D.psu_col]||'').trim().toUpperCase() : '';
    return pv.indexOf('RESOLVED BY FIFI') !== -1 || pv.indexOf('ARRANGED BY FIFI') !== -1;
  });

  var t30  = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t<=30; });
  var t60  = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t>30 && t<=60; });
  var t60p = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t>60; });

  DRILL.path = [
    {lbl:'Total Received',             render: drillTotal},
    {lbl:'Discrepant ('+discRows.length+')', render: drillDiscrepant},
    {lbl:'FIFI ('+fifiRows.length+')', render: drillFifi}
  ];
  renderBreadcrumb();

  function card(icon, lbl, rows, color, kc, kb, kt, kg, key){
    var pct = fifiRows.length ? (rows.length/fifiRows.length*100).toFixed(1)+'%' : '—';
    return '<div class="kpi" onclick="drillTatTable(\''+key+'\')" '
      +'style="--kc:'+kc+';--kb:'+kb+';--kt:'+kt+';--kg:'+kg+';cursor:pointer">'
      +'<div class="kpi-top"><div class="kpi-icon">'+icon+'</div>'
      +'<span class="kpi-delta" style="color:'+color+'">'+pct+'</span></div>'
      +'<div class="kpi-label">'+lbl+'</div>'
      +'<div class="kpi-val">'+rows.length+'</div>'
      +'<div style="font-size:11px;color:var(--text3);margin-top:4px">Click to view records</div>'
      +'</div>';
  }

  var html =
    '<div class="sec-hd" style="margin-bottom:1rem">'
    +'<div><div class="sec-title" style="font-size:15px">FIFI Cases — TAT Breakdown</div>'
    +'<div class="sec-sub">'+fifiRows.length+' FIFI cases · TAT in minutes</div></div>'
    +'</div>'
    +'<div class="kpi-grid">'
    + card('⚡','Cleared ≤ 30 min', t30,  'var(--green-d)', 'var(--green)','var(--green-l)','var(--green-d)','rgba(22,163,74,.15)',  'tat30')
    + card('🕐','Cleared ≤ 60 min', t60,  'var(--amber-d)', 'var(--amber)','var(--amber-l)','var(--amber-d)','rgba(217,119,6,.15)',  'tat60')
    + card('🐢','Cleared > 60 min',  t60p, 'var(--red)',     'var(--red)',  'var(--red-lt)', 'var(--red)',    'var(--red-15)',         'tat60p')
    +'</div>';

  // store fifi rows for TAT drill
  DRILL._fifiRows = fifiRows;
  document.getElementById('cascade-body').innerHTML = html;
}

/* ── Level 4a: TAT → table ── */
function drillTatTable(key){
  var fifiRows = DRILL._fifiRows || [];
  var rows, lbl;
  if(key==='tat30') {
    rows = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t<=30; });
    lbl  = 'FIFI · Cleared ≤ 30 min';
  } else if(key==='tat60') {
    rows = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t>30 && t<=60; });
    lbl  = 'FIFI · Cleared ≤ 60 min';
  } else {
    rows = fifiRows.filter(function(r){ var t=getTatMins(r); return t!==null && t>60; });
    lbl  = 'FIFI · Cleared > 60 min';
  }

  DRILL.path.push({lbl: lbl, render: function(){ drillTatTable(key); }});
  renderBreadcrumb();
  DRILL.rows = rows;
  DRILL.page = 1;
  renderCascadeTable(lbl);
}

/* ── Level 4b: FLOD table ── */
function drillFlodTable(mode){
  var src = FD.total || [];
  var rows, lbl;
  if(mode === 'nondisc'){
    rows = src.filter(function(r){ return isNonDisc(r); });
    lbl  = 'Non-Discrepant — FLOD Revert';
  } else {
    // discrepant FLOD: has 1st hold reason, excluding the 5 non-disc values
    rows = src.filter(function(r){
  if(!isDisc(r)) return false;

  var pv = D.psu_col ? String(r[D.psu_col]||'').trim().toUpperCase() : '';

  return pv.indexOf('RESOLVED BY FIFI') === -1 &&
         pv.indexOf('ARRANGED BY FIFI') === -1;
});
    lbl  = 'Discrepant — FLOD Revert';
  }

  DRILL.path.push({lbl: lbl, render: function(){ drillFlodTable(mode); }});
  renderBreadcrumb();
  DRILL.rows = rows;
  DRILL.page = 1;
  renderCascadeTable(lbl);
}

/* ── Table renderer (shared) ── */
function renderCascadeTable(title){
  var cols  = getSortedCols(D.columns);
  var rows  = DRILL.rows;
  var total = rows.length;
  var pages = Math.max(1, Math.ceil(total / PAGE_SZ));
  if(DRILL.page > pages) DRILL.page = pages;
  var paged = rows.slice((DRILL.page-1)*PAGE_SZ, DRILL.page*PAGE_SZ);

  var hh = '<tr><th>#</th>';
  cols.forEach(function(c){
    hh += '<th title="'+ea(c)+'">'+esc(c)+'</th>';
  });
  hh += '</tr>';

  var bh = '';
  if(!paged.length){
    bh = '<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No records</td></tr>';
  } else {
    paged.forEach(function(r, i){
      bh += '<tr><td class="row-num">'+((DRILL.page-1)*PAGE_SZ+i+1)+'</td>';
      cols.forEach(function(c){
        var v = (r[c]||'').toString();
        if(D.status_col && c===D.status_col)       bh += '<td>'+mkBadge(v)+'</td>';
        else if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT') bh += '<td style="font-weight:700;font-family:var(--font);color:var(--blue-d)">'+esc(v)+'</td>';
        else if(c==='TAT_SCENARIO')         bh += '<td>'+mkScenarioBadge(v)+'</td>';
        else                               bh += '<td title="'+ea(v)+'">'+esc(v)+'</td>';
      });
      bh += '</tr>';
    });
  }

  var html =
    '<div class="card">'
    +'<div class="card-hd">'
    +'<div><div class="card-title">'+esc(title)+'</div>'
    +'<div style="font-size:12px;color:var(--text2);margin-top:2px">'+total+' record'+(total!==1?'s':'')+'</div></div>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn-sm btn-csv" onclick="exportCascadeCSV()">⬇ Export</button>'
    +'</div>'
    +'</div>'
    +'<div class="tbl-scroll"><table><thead>'+hh+'</thead><tbody>'+bh+'</tbody></table></div>'
    +(pages>1?'<div class="pagination">'+mkPg(DRILL.page,pages,'cascadeGoPage')+'</div>':'')
    +'</div>';

  document.getElementById('cascade-body').innerHTML = html;
}

function cascadeGoPage(p){ DRILL.page=p; renderCascadeTable(DRILL.path[DRILL.path.length-1].lbl); }

function exportCascadeCSV(){
  var cols  = getSortedCols(D.columns);
  var lines = [cols.join(',')];
  DRILL.rows.forEach(function(r){
    lines.push(cols.map(function(c){
      return '"'+(r[c]||'').toString().replace(/"/g,'""')+'"';
    }).join(','));
  });
  dlCsv((DRILL.path[DRILL.path.length-1].lbl||'export').replace(/\s+/g,'_')+'.csv', lines.join('\n'));
}

/* ═══════════════════════════ UPLOAD ══════════════════════════════════════ */
var dz = document.getElementById('drop-zone');
dz.addEventListener('dragover', function(e){e.preventDefault();dz.classList.add('drag')});
dz.addEventListener('dragleave',function(){dz.classList.remove('drag')});
dz.addEventListener('drop', function(e){e.preventDefault();dz.classList.remove('drag');var f=e.dataTransfer.files[0];if(f)doUpload(f)});
document.getElementById('file-input').addEventListener('change',function(e){if(e.target.files[0])doUpload(e.target.files[0])});

function doUpload(file){
  setErr(''); setSpin(true);
  var fd = new FormData(); fd.append('file', file);
  fetch('/api/upload',{method:'POST',body:fd})
    .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(r){
      setSpin(false);
      if(!r.ok){setErr(r.j.error||'Upload failed');return;}
      D = r.j;
      initDash(file.name);
    })
    .catch(function(){setSpin(false);setErr('Cannot reach server — run app.py first')});
}
function setErr(m){var e=document.getElementById('up-err');e.style.display=m?'block':'none';e.textContent=m?'⚠ '+m:''}
function setSpin(on){document.getElementById('up-spin').style.display=on?'block':'none'}

/* ═══════════════════════════ INIT ════════════════════════════════════════ */

function updateBannerDate(){

  var banner = document.getElementById('banner-sub');
  if (!banner) return;

  var rows = FD.total || [];

  // FILTER SELECTED
  if (F_FROM || F_TO) {

    banner.textContent =
      'Showing data from ' +
      (F_FROM || 'Start') +
      ' to ' +
      (F_TO || 'Today');

    return;
  }

  var minDate = null;
  var maxDate = null;

  for (var i = 0; i < rows.length; i++) {

    var rd = parseRowDate(rows[i]);
    if (!rd) continue;

    // ISO string compare works perfectly
    if (!minDate || rd < minDate) minDate = rd;
    if (!maxDate || rd > maxDate) maxDate = rd;
  }

banner.innerHTML =
    'Available data from ' +
    '<span style="font-weight: bold; font-size: 1.15em; color: white;">' + (minDate || '—') + '</span>' +
    ' to ' +
    '<span style="font-weight: bold; font-size: 1.15em; color: white;">' + (maxDate || '—') + '</span>';
}

function initDash(filename){

  console.log('initDash running');

  F_FROM='';
  F_TO='';
  F_CITY='';
  F_QD='';
  FD={};

  document.getElementById('page-upload').style.display='none';
  document.getElementById('app-shell').style.display='block';

  var tb=document.getElementById('tb-file');
  if(tb) tb.textContent='📄 '+filename;

  var tat=document.getElementById('tat-col-note');
  if(tat && D.tat_col){
    tat.textContent='From: '+D.tat_col;
  }

  // var banner=document.getElementById('banner-sub');
  // if(banner && D.date_col){
  //   banner.textContent='Date column: '+D.date_col;
  // }
 populateCityDrop();

  console.log('after populate');

  buildFD();
  updateBannerDate();
  updateKPIs();
  renderFilterPills();
  updateCityPanel();
  buildHomeCharts();

  goPage('home');
}


function populateCityDrop(){
  console.log('D =>', D);
  console.log('analytics =>', D.analytics);
  console.log('tpc_dist =>', D.analytics.tpc_dist);
  console.log('tpc_col =>', D.tpc_col);
  var sel=document.getElementById('f-city');

  while(sel.options.length>1)
    sel.remove(1);

  var rows = D.datasets.total || [];

var mappedCities = rows.map(function(r){

  var city = String(r[D.tpc_col] || '').trim();

  if(city === 'CPU' || city === 'CPU-KHI'){
    return 'Karachi-Import';
  }

  return city;
});

var cities = [...new Set(
  mappedCities.filter(function(v){
    return v && v !== 'Unknown' && v.toLowerCase() !== 'nan';
  })
)].sort();
cities.forEach(function(city){

  var label = city;

  // UI label mapping
  if(city === 'CPU' || city === "CPU-KHI"){
    label = 'Karachi-Import';
  }
  else if(city === 'KHI'){
    label = 'Karachi-Export';
  }
  else if(city ===  "FSD" ){
    label = 'Faislabad';
  }
  else if(city ===  "GJR" ){
    label = 'Gujranwala';
  }
  else if(city ===  "ISB" ){
    label = 'Islamabad';
  }
  else if(city ===  "LHR" ){
    label = 'Lahore';
  }
  else if(city ===  "MTN" ){
    label = 'Multan';
  }
  else if(city ===  "SKT" ){
    label = 'Sialkot';
  }



  var o = document.createElement('option');

  // keep original value for filtering
  o.value = city;

  // show friendly label in UI
  o.textContent = label;

  sel.appendChild(o);
});
}



function resetApp(){
  for(var k in CHARTS){if(CHARTS.hasOwnProperty(k)){try{CHARTS[k].destroy()}catch(e){}}}
  CHARTS={};D=null;ACTIVE=null;FD={};
  document.getElementById('page-upload').style.display='flex';
  document.getElementById('app-shell').style.display='none';
  document.getElementById('file-input').value='';
  closeDetail();
}

/* ═══════════════════════════ DATE HELPERS ════════════════════════════════ */
function todayStr(){var d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function p2(n){return n<10?'0'+n:String(n)}

function parseRowDate(r){
  if(!D.date_col) return null;
  var val=r[D.date_col]; if(!val||val==='') return null;
  var s=String(val).trim();
  var iso=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(iso) return iso[1]+'-'+iso[2]+'-'+iso[3];
  var dmy=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(dmy) return dmy[3]+'-'+p2(parseInt(dmy[2]))+'-'+p2(parseInt(dmy[1]));
  var dmy2=s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/); if(dmy2) return dmy2[3]+'-'+p2(parseInt(dmy2[1]))+'-'+p2(parseInt(dmy2[2]));
  return null;
}

function setQD(type){
  F_QD=type; hiQD(type);
  var d=new Date(),today=todayStr();
  if(type==='today'){F_FROM=today;F_TO=today}
  else if(type==='yesterday'){var y=new Date(d);y.setDate(d.getDate()-1);var ys=y.getFullYear()+'-'+p2(y.getMonth()+1)+'-'+p2(y.getDate());F_FROM=ys;F_TO=ys}
  else if(type==='week'){var dow=d.getDay();var mon=new Date(d);mon.setDate(d.getDate()-(dow===0?6:dow-1));F_FROM=mon.getFullYear()+'-'+p2(mon.getMonth()+1)+'-'+p2(mon.getDate());F_TO=today}
  else if(type==='month'){F_FROM=d.getFullYear()+'-'+p2(d.getMonth()+1)+'-01';F_TO=today}
  document.getElementById('f-from').value=F_FROM;
  document.getElementById('f-to').value=F_TO;
  applyFilters();
}
function hiQD(type){
  ['today','yesterday','week','month'].forEach(function(k){document.getElementById('qd-'+k).classList.remove('active')});
  if(type){var el=document.getElementById('qd-'+type);if(el)el.classList.add('active');}
}
function applyFilters(){
  if(!D) return;

  F_FROM = document.getElementById('f-from').value;
  F_TO   = document.getElementById('f-to').value;
  F_CITY = document.getElementById('f-city').value;

  var d = new Date();
  var today = todayStr();

  var y = new Date(d);
  y.setDate(d.getDate() - 1);
  var ys = y.getFullYear()+'-'+p2(y.getMonth()+1)+'-'+p2(y.getDate());

  var dow = d.getDay();
  var mon = new Date(d);
  mon.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1));
  var monS = mon.getFullYear()+'-'+p2(mon.getMonth()+1)+'-'+p2(mon.getDate());

  var mthS = d.getFullYear()+'-'+p2(d.getMonth()+1)+'-01';

  /* ── FIX: handle partial / single-date selection ── */
  if(F_FROM && !F_TO) {
    F_TO = F_FROM;
  }
  if(!F_FROM && F_TO) {
    F_FROM = F_TO;
  }

  /* ── Quick Detection ── */
  if(F_FROM === today && F_TO === today) F_QD = 'today';
  else if(F_FROM === ys && F_TO === ys) F_QD = 'yesterday';
  else if(F_FROM === monS && F_TO === today) F_QD = 'week';
  else if(F_FROM === mthS && F_TO === today) F_QD = 'month';
  else F_QD = '';

  hiQD(F_QD);

  buildFD();
  updateKPIs();
  renderFilterPills();
  updateCityPanel();
  buildHomeCharts();
  closeDetail();
}
function resetFilters(){
  F_FROM='';F_TO='';F_CITY='';F_QD='';
  document.getElementById('f-from').value='';
  document.getElementById('f-to').value='';
  document.getElementById('f-city').value='';
  hiQD('');
  buildFD(); updateKPIs(); renderFilterPills(); updateCityPanel(); buildHomeCharts(); closeDetail();
}

/* ═══════════════════════════ FILTERED DATASETS ═══════════════════════════ */
function buildFD(){
  var all = D.datasets.total || [];
  var result = [];
  for(var i=0;i<all.length;i++){
    var r=all[i];
    if(F_FROM||F_TO){
      var rd=parseRowDate(r); if(!rd) continue;
      if(F_FROM&&rd<F_FROM) continue;
      if(F_TO&&rd>F_TO) continue;
    }
    if(F_CITY){

  var city = D.tpc_col
    ? String(r[D.tpc_col] || '').trim()
    : '';

  // Merge CPU + CPU-KHI
  if(city === 'CPU' || city === 'CPU-KHI'){
    city = 'Karachi-Import';
  }
  if(city !== F_CITY) continue;
}
    result.push(r);
  }
  function ia(r){return D.status_col?String(r[D.status_col]||'').trim().toUpperCase():''}
  function psu(r){return D.psu_col?String(r[D.psu_col]||'').trim().toUpperCase():''}
  function tatV(r){if(!D.tat_col)return null;var v=parseFloat(r[D.tat_col]||'');return isNaN(v)?null:v}

  FD.total=result;
  FD.cleared=[];FD.hold=[];FD.closed=[];FD.hit=[];FD.duplicate=[];
  FD.cl_issued=[];FD.fifi=[];FD.cl_cg=[];FD.cl_fifi_cg=[];FD.cl_tpc=[];FD.cl_tpc_cg=[];
  FD.tat30=[];FD.tat60=[];FD.tat60p=[];
  FD.hold_flod = [];
  FD.hold_slod = [];
 for(var j=0;j<result.length;j++){
    // ── declare rv, pv, tv FIRST ──────────────────────────────────────────
    var rv = ia(result[j]);
    var pv = psu(result[j]);
    var tv = tatV(result[j]);

    // ── Status buckets ────────────────────────────────────────────────────
    if(rv==='CLEARED')               FD.cleared.push(result[j]);
    
    if (
    (hasH1 || hasH2) && 
    noPSU && 
    rv !== 'CLOSED' &&
    rv !==' CANCEL' &&
    rv !== 'DUPLICATE' 
    ) {
      FD.hold.push(result[j]);
    }   

    if(rv==='CLOSED'||rv==='CANCEL' || rv==='DUPLICATE') FD.closed.push(result[j]);
    if(rv==='HIT')                   FD.hit.push(result[j]);
    if(rv==='DUPLICATE')             FD.duplicate.push(result[j]);

    // ── PSU remarks buckets ───────────────────────────────────────────────
    if(pv.indexOf('CL ISSUED DIRECTLY')    !==-1) FD.cl_issued.push(result[j]);
    if(pv.indexOf('RESOLVED BY FIFI')      !==-1||
       pv.indexOf('ARRANGED BY FIFI')      !==-1) FD.fifi.push(result[j]);
    if(pv.indexOf('CL ISSUED AFTER CG')    !==-1&&
       pv.indexOf('TPC')===-1)              FD.cl_cg.push(result[j]);
    if(pv.indexOf('CL ISSUED AFTER TPC')   !==-1&&
       pv.indexOf('/CG')===-1)              FD.cl_tpc.push(result[j]);
    if(pv.indexOf('CL ISSUED AFTER TPC/CG')!==-1) FD.cl_tpc_cg.push(result[j]);
    if(pv.indexOf('CL ISSUED AFTER FIFI/CG')!==-1) FD.cl_fifi_cg.push(result[j]);

    // ── TAT buckets ───────────────────────────────────────────────────────
    if(tv!==null){
      if(tv<=30)      FD.tat30.push(result[j]);
      else if(tv<=60) FD.tat60.push(result[j]);
      else            FD.tat60p.push(result[j]);
    }

// ── FLOD / SLOD ──────────────────────────────────────────────
// DO NOT check IA status (rv) — only check column values

var h1Val  = D.hold1_col ? String(result[j][D.hold1_col] || '').trim() : '';
var h2Val  = D.hold2_col ? String(result[j][D.hold2_col] || '').trim() : '';
var psuVal = D.psu_col   ? String(result[j][D.psu_col]   || '').trim() : '';

var hasH1 = h1Val  !== '' && h1Val.toLowerCase()  !== 'nan';
var hasH2 = h2Val  !== '' && h2Val.toLowerCase()  !== 'nan';
var noPSU = psuVal === '' || psuVal.toLowerCase()  === 'nan';

// FLOD: 1st hold reason filled  +  PSU REMARKS empty
// if (hasH1 && noPSU) FD.hold_flod.push(result[j]);

// // SLOD: 2nd hold reason filled  +  PSU REMARKS empty
// // (covers both: h2 alone  OR  h1+h2 together — both reduce to hasH2 && noPSU)
// if (hasH2 && noPSU) FD.hold_slod.push(result[j]);
if (hasH1 && !hasH2 && noPSU && 
    rv !== 'CLOSED' &&
    rv !==' CANCEL' &&
    rv !== 'DUPLICATE' ) {
   FD.hold_flod.push(result[j]);
}

if (hasH2 && noPSU && 
    rv !== 'CLOSED' &&
    rv !==' CANCEL' &&
    rv !== 'DUPLICATE' ) {
   FD.hold_slod.push(result[j]);
}

}
}

/* ═══════════════════════════ KPI UPDATE ══════════════════════════════════ */
function updateKPIs(){
  var keys=['total','cleared','hold','closed','hit','duplicate',
            'cl_issued','fifi','cl_cg','cl_tpc','cl_tpc_cg','cl_fifi_cg',
            'tat30','tat60','tat60p'];
  for(var i=0;i<keys.length;i++){
    var el=document.getElementById('kv-'+keys[i]);
    if(el) el.textContent=(FD[keys[i]]||[]).length;
  }
  var total=(FD.total||[]).length||1;
  var flods = FD.hold_flod || [] ;
  var solds = FD.hold_slod || [];
  var hold_total = flods.length + solds.length;
  function pct(n){return total>1?(n/total*100).toFixed(1)+'%':'—'}
  document.getElementById('kd-cleared').textContent  = pct((FD.cleared||[]).length);
  document.getElementById('kd-hold').textContent     = pct(hold_total);
  document.getElementById('kv-hold').textContent = hold_total;
  document.getElementById('kd-cl_issued').textContent= pct((FD.cl_issued||[]).length);
  document.getElementById('kd-fifi').textContent     = pct((FD.fifi||[]).length);
  document.getElementById('kd-cl_cg').textContent    = pct((FD.cl_cg||[]).length);
var el = document.getElementById('kd-cl_fifi_cg');
if(el){
    el.textContent = pct((FD.cl_fifi_cg||[]).length);
}
  document.getElementById('kd-cl_tpc').textContent   = pct((FD.cl_tpc||[]).length);
  document.getElementById('kd-cl_tpc_cg').textContent= pct((FD.cl_tpc_cg||[]).length);
  // document.getElementById('kd-hold_flod').textContent = pct((FD.hold_flod||[]).length);
  // document.getElementById('kd-hold_slod').textContent = pct((FD.hold_slod||[]).length);
  // Banner
  document.getElementById('bs-total').textContent  = (FD.total||[]).length;
  document.getElementById('bs-cleared').textContent= (FD.cleared||[]).length;
  document.getElementById('bs-hold').textContent   = (FD.hold||[]).length;
  var sum=0,cnt=0;
  (FD.total||[]).forEach(function(r){
    if(D.tat_col){var v=parseFloat(r[D.tat_col]||'');if(!isNaN(v)){sum+=v;cnt++;}}
  });
  document.getElementById('bs-tat').textContent = cnt>0?(sum/cnt).toFixed(0)+'m':'—';
  document.getElementById('kpi-note').textContent =
    (F_FROM||F_CITY)?'Filtered view — click card to drill down':'Click any card to view records';
  buildProgressBars();
}

function buildProgressBars(){
  var t = (FD.total || []).length || 1;

  var flods = FD.hold_flod || [];
  var slods = FD.hold_slod || [];
  var hold_total = flods.length + slods.length;

  var items=[
    {l:'Total Cleared', val:(FD.cleared||[]).length, c:'#D97706'},
    {l:'Hold', val:hold_total, c:'#D97706'},
    {l:'Closed', val:(FD.closed||[]).length, c:'#1E5FA8'},
    {l:'FIFI/CG', val:(FD.cl_fifi_cg||[]).length, c:'#C8102E'},
    {l:'Duplicate', val:(FD.duplicate||[]).length, c:'#7C3AED'},
    {l:'Non Discrepant', val:(FD.cl_issued||[]).length, c:'#0D9488'},
    {l:'FIFI', val:(FD.fifi||[]).length, c:'#003A8F'},
    {l:'>60 min', val:(FD.tat60p||[]).length, c:'#E8293F'}
  ];

  var html='';

  for(var i=0;i<items.length;i++){
    var pct=(items[i].val/t*100).toFixed(1);

    html += '<div class="prog-row">' +
      '<span class="prog-lbl">' + items[i].l + '</span>' +
      '<div class="prog-track">' +
      '<div class="prog-fill" style="width:' + pct + '%;background:' + items[i].c + '"></div>' +
      '</div>' +
      '<span class="prog-val">' + items[i].val + '</span>' +
      '</div>';
  }

  document.getElementById('progress-bars').innerHTML = html;
}

function getCityLabel(city){

  city = String(city || '').trim();

  var map = {
    'LHR': 'Lahore',
    'KHI': 'Karachi',
    'ISB': 'Islamabad',
    'RWP': 'Rawalpindi',
    'FSD': 'Faisalabad',
    'fsd': 'Faisalabad',
    'MTN': 'Multan',
    'PEW': 'Peshawar',
    'UET': 'Quetta',
    'HYD': 'Hyderabad',
    'GJR': 'Gujranwala',
    'SKT': 'Sialkot',
     
    'CPU': 'Karachi-Import',
    'CPU-KHI': 'Karachi-Import'
  };

  return map[city] || city;
}

function renderFilterPills(){
  var html='';
  if(F_FROM||F_TO){
    var lbl=F_FROM===F_TO?F_FROM:(F_FROM||'…')+' → '+(F_TO||'…');
    html+='<span class="af-pill">📅 '+esc(lbl)+'<button class="af-x" onclick="clearDate()">×</button></span>';
  }
if(F_CITY){
  html +=
    '<span class="af-pill">🏙️ ' +
    esc(getCityLabel(F_CITY)) +
    '<button class="af-x" onclick="clearCity()">×</button></span>';
}
  document.getElementById('af-row').innerHTML=html;
}


function clearDate(){F_FROM='';F_TO='';F_QD='';document.getElementById('f-from').value='';document.getElementById('f-to').value='';hiQD('');buildFD();updateKPIs();renderFilterPills();updateCityPanel();buildHomeCharts();closeDetail();}
function clearCity(){F_CITY='';document.getElementById('f-city').value='';buildFD();updateKPIs();renderFilterPills();updateCityPanel();buildHomeCharts();closeDetail();}

function updateCityPanel(){
  var panel=document.getElementById('city-panel');
  if(!F_CITY){panel.style.display='none';return;}
  panel.style.display='block';
  document.getElementById('city-panel-title').textContent=esc(getCityLabel(F_CITY))+' — Case Overview';
  var t=(FD.total||[]).length||1;
var items = [
  {icon:'<span id="nicon"><i class="fa-solid fa-clipboard-list"></i></span>', lbl:'Total',     val:t,                         color:'var(--red)',     sub:'All records'},
  {icon:'<span id="nicon"><i class="fa-solid fa-circle-check"></i></span>',  lbl:'Cleared',   val:(FD.cleared||[]).length,   color:'var(--green-d)', sub:pctStr((FD.cleared||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-circle-pause"></i></span>',  lbl:'On Hold',   val:(FD.hold||[]).length,      color:'var(--amber-d)', sub:pctStr((FD.hold||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-lock"></i></span>',          lbl:'Closed',    val:(FD.closed||[]).length,    color:'var(--blue-d)',  sub:pctStr((FD.closed||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-share-from-square"></i></span>', lbl:'CL Direct', val:(FD.cl_issued||[]).length,color:'var(--teal-d)',sub:pctStr((FD.cl_issued||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-handshake"></i></span>',      lbl:'FIFI',      val:(FD.fifi||[]).length,      color:'var(--navy)',    sub:pctStr((FD.fifi||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-bullseye"></i></span>',      lbl:'HIT',       val:(FD.hit||[]).length,       color:'var(--red)',     sub:pctStr((FD.hit||[]).length,t)},
  {icon:'<span id="nicon"><i class="fa-solid fa-copy"></i></span>',          lbl:'Duplicate', val:(FD.duplicate||[]).length,color:'var(--purple-d)',sub:pctStr((FD.duplicate||[]).length,t)},
];
  var html='';
  items.forEach(function(it){
    html+='<div class="city-card"><div class="cc-icon">'+it.icon+'</div>'
      +'<div class="cc-label">'+it.lbl+'</div>'
      +'<div class="cc-val" style="color:'+it.color+'">'+it.val+'</div>'
      +'<div class="cc-sub">'+it.sub+'</div></div>';
  });
  document.getElementById('city-grid').innerHTML=html;
}


function pctStr(n,t){return t>0?(n/t*100).toFixed(1)+'%':'0%'}
Chart.register(ChartDataLabels);
/* ═══════════════════════════ NAVIGATION ══════════════════════════════════ */
function goPage(pg){
  document.querySelectorAll('.page').forEach(function(p){p.classList.remove('active');p.style.display='none'});
  document.querySelectorAll('.nav-item').forEach(function(n){n.classList.remove('active')});
  var tgt=document.getElementById('pg-'+pg);
  if(tgt){tgt.classList.add('active');tgt.style.display='block'}
  document.querySelectorAll('.nav-item').forEach(function(n){if(n.getAttribute('data-page')===pg)n.classList.add('active')});
  var m=PMETA[pg]||{};
  document.getElementById('tb-title').textContent=m.t||pg;
  document.getElementById('tb-sub').textContent=m.s||'';
  if(!D) return;
  if(pg==='analytics'){buildAnalytics();runCompare();}
  if(pg==='cleared')  buildClearedPage();
  if(pg==='dept')     buildDeptPage();
  if(pg==='tatpage')  buildTatPage();
  if(pg==='workflow') buildWorkflow();
  if(pg==='tpc')      buildTpc();
  if(pg==='fifi') buildFifiPage();
}

/* ═══════════════════════════ HOME CHARTS ══════════════════════════════════ */
function dch(id){if(CHARTS[id]){CHARTS[id].destroy();delete CHARTS[id]}}

function buildHomeCharts() {
  console.log('FD.total length:', (FD.total||[]).length);
  console.log('D.status_col:', D.status_col);
  console.log('Sample row:', (FD.total||[])[0]);
  var rows = FD.total || [];
 
  // ── Doughnut: read FINAL_STATUS directly ─────────────────────────────────
  var dist = {};
  var cmap = {
    CLEARED:'#16A34A', HOLD:'#D97706', CLOSED:'#1E5FA8',
    HIT:'#C8102E', DUPLICATE:'#7C3AED', UNKNOWN:'#94A3B8',
    
  };
  rows.forEach(function(r) {
    var v = String(r['FINAL_STATUS'] || '').trim().toUpperCase() || 'UNKNOWN';
    dist[v] = (dist[v] || 0) + 1;
  });

  // Debug — remove after confirming
  console.log('FINAL_STATUS dist:', dist);
  console.log('Sample row FINAL_STATUS:', rows[0] && rows[0]['FINAL_STATUS']);

  var dl = [], dv = [], bgc = [];
  Object.keys(dist).forEach(function(k) {
    dl.push(k); dv.push(dist[k]); bgc.push(cmap[k] || '#94A3B8');
  });

  dch('dist');
  CHARTS['dist'] = new Chart(document.getElementById('chart-dist'), {
    type: 'doughnut',
    data: {
      labels: dl,
      datasets: [{ data: dv, backgroundColor: bgc, borderWidth: 2, borderColor: '#fff', hoverOffset: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font:{size:11}, padding:12, color:'#5A6280' }}}
    }
  });

  // ── Show daily vs monthly ─────────────────────────────────────────────────
  var showDaily = !!(F_FROM || F_TO);
  document.getElementById('daily-card').style.display   = showDaily ? '' : 'none';
  document.getElementById('monthly-card').style.display = showDaily ? 'none' : '';
  if (showDaily) buildDailyChart(rows);
  else buildMonthlyChart(D.analytics.monthly || []);
}


function buildDailyChart(rows) {
  var byDate = {};

  rows.forEach(function(r) {
    // ── Try D.date_col first, then FINAL_STATUS fallback ─────────────────
    var raw = (D.date_col && r[D.date_col]) ? String(r[D.date_col]).trim() : '';
    if (!raw) return;

    // Parse "DD/MM/YYYY HH:MM" or "YYYY-MM-DD ..." → key "YYYY-MM-DD"
    var key = '';
    var m;
    if ((m = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/))) {
      key = m[3] + '-' + m[2] + '-' + m[1];          // DD/MM/YYYY
    } else if ((m = raw.match(/^(\d{4}-\d{2}-\d{2})/))) {
      key = m[1];                                      // YYYY-MM-DD
    } else if ((m = raw.match(/^(\d{2})-(\d{2})-(\d{4})/))) {
      key = m[3] + '-' + m[2] + '-' + m[1];          // DD-MM-YYYY
    }
    if (!key) return;

    if (!byDate[key]) byDate[key] = { t:0, c:0, h:0, cl:0 };
    byDate[key].t++;
    var v = String(r['FINAL_STATUS'] || '').trim().toUpperCase();
    if (v === 'CLEARED') byDate[key].c++;
    if (v === 'HOLD')    byDate[key].h++;
    if (v === 'CLOSED')  byDate[key].cl++;
  });

  console.log('Daily byDate:', byDate); // debug

  var dates=[], tot=[], clr=[], hld=[], cls=[];
  Object.keys(byDate).sort().forEach(function(d) {
    var pts = d.split('-');
    dates.push(pts[2]+'/'+pts[1]);
    tot.push(byDate[d].t); clr.push(byDate[d].c);
    hld.push(byDate[d].h); cls.push(byDate[d].cl);
  });

  dch('daily');
  CHARTS['daily'] = new Chart(document.getElementById('chart-daily'), {
    type: 'bar',
    data: { labels: dates, datasets: [
      { label:'Cleared', data:clr, backgroundColor:'rgba(22,163,74,.78)',  borderRadius:4 },
      { label:'Hold',    data:hld, backgroundColor:'rgba(217,119,6,.78)',  borderRadius:4 },
      { label:'Closed',  data:cls, backgroundColor:'rgba(30,95,168,.78)',  borderRadius:4 },
    ]},
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ position:'bottom', labels:{ font:{size:11}, padding:10, color:'#5A6280' }}},
      scales:{
        x:{ grid:{display:false}, ticks:{font:{size:11},color:'#9AA0B8'}},
        y:{ grid:{color:'#E2E5EE'}, ticks:{font:{size:11},color:'#9AA0B8'}}
      }
    }
  });
}


function buildMonthlyChart(monthly) {
  console.log('Monthly data:', monthly); // debug

  var ml=[], mc=[], mh=[], mcl=[];
  monthly.forEach(function(mo) {
    // ts is "YYYY-MM" — parse safely without split fragility
    var ts = mo.ts || '';
    var yr = parseInt(ts.substring(0,4),10);
    var mn = parseInt(ts.substring(5,7),10) - 1;
    var label = '';
    if (!isNaN(yr) && !isNaN(mn)) {
      label = new Date(yr, mn, 1).toLocaleString('default', { month:'short', year:'2-digit' });
    } else {
      label = ts; // fallback: show raw
    }
    ml.push(label);
    mc.push(mo.cleared || 0);
    mh.push(mo.hold    || 0);
    mcl.push(mo.closed || 0);
  });

  dch('monthly');
  CHARTS['monthly'] = new Chart(document.getElementById('chart-monthly'), {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label:'Cleared', data:mc,  backgroundColor:'rgba(22,163,74,.75)', borderRadius:4 },
      { label:'Hold',    data:mh,  backgroundColor:'rgba(217,119,6,.75)', borderRadius:4 },
      { label:'Closed',  data:mcl, backgroundColor:'rgba(30,95,168,.75)', borderRadius:4 },
    ]},
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ position:'bottom', labels:{ font:{size:11}, padding:10, color:'#5A6280' }}},
      scales:{
        x:{ grid:{display:false}, ticks:{font:{size:11},color:'#9AA0B8'}},
        y:{ grid:{color:'#E2E5EE'}, ticks:{font:{size:11},color:'#9AA0B8'}}
      }
    }
  });
}



/* ═══════════════════════════ DETAIL PANEL ════════════════════════════════ */
var KPI_KEYS=['total','cleared','hold','closed','cl_issued','fifi','cl_cg','cl_tpc','cl_tpc_cg','cl_fifi_cg',
              'hit','duplicate','tat30','tat60','tat60p','hold_flod','hold_slod'];

// function showDetail(key){
//   KPI_KEYS.forEach(function(k){var el=document.getElementById('kpi-'+k);if(el)el.classList.remove('active')});
//   var el=document.getElementById('kpi-'+key); if(el) el.classList.add('active');
  // ACTIVE=key; SORT_COL=null; SORT_DIR='asc'; PAGE=1;
//   document.getElementById('search-input').value='';
//   var suffix='';
//   if(F_CITY) suffix+=' — '+F_CITY;
//   if(F_FROM) suffix+=' ('+F_FROM+(F_FROM!==F_TO?' to '+F_TO:'')+')';
//   document.getElementById('detail-title').textContent=(LBL[key]||key)+suffix;
//   var panel=document.getElementById('detail-panel');
//   panel.classList.remove('show');
//   setTimeout(function(){panel.classList.add('show')},10);
//   applyRender();
//   setTimeout(function(){panel.scrollIntoView({behavior:'smooth',block:'start'})},60);
// }
function showDetail(key){

  KPI_KEYS.forEach(function(k){
    var el=document.getElementById('kpi-'+k);
    if(el) el.classList.remove('active');
  });

  var el=document.getElementById('kpi-'+key);
  if(el) el.classList.add('active');

  ACTIVE = key;
  SORT_COL = null;
  SORT_DIR = 'asc';
  PAGE = 1;

  document.getElementById('search-input').value='';

  var suffix='';
  if(F_CITY) suffix+=' — '+F_CITY;
  if(F_FROM) suffix+=' ('+F_FROM+(F_FROM!==F_TO?' to '+F_TO:'')+')';

  document.getElementById('detail-title').textContent =
    (LBL[key] || key) + suffix;

  var clearanceSection = document.getElementById('clearance-breakdown-section');

  // ── IF CLEARED CLICKED ─────────────────────
  if(key === 'cleared'){

    clearanceSection.style.display = 'block';

    // hide table initially
    document.getElementById('detail-panel').classList.remove('show');

    // scroll to clearance section
    setTimeout(function(){
      clearanceSection.scrollIntoView({
        behavior:'smooth',
        block:'start'
      });
    }, 60);

    return;
  }

  // ── OTHER KPI CLICKED ──────────────────────
  clearanceSection.style.display = 'none';

  var panel=document.getElementById('detail-panel');

  panel.classList.remove('show');

  setTimeout(function(){
    panel.classList.add('show');
  },10);

  applyRender();

  setTimeout(function(){
    panel.scrollIntoView({
      behavior:'smooth',
      block:'start'
    });
  },60);
}

function closeDetail(){
  var panel=document.getElementById('detail-panel');
  panel.classList.remove('show','expanded');
  document.body.style.overflow='';
  var btn=document.getElementById('btn-exp'); if(btn) btn.textContent='⛶ Expand';
  KPI_KEYS.forEach(function(k){var el=document.getElementById('kpi-'+k);if(el)el.classList.remove('active')});
  ACTIVE=null;
}

function toggleExpand(){
  var panel=document.getElementById('detail-panel'),btn=document.getElementById('btn-exp');
  var exp=panel.classList.contains('expanded');
  if(exp){panel.classList.remove('expanded');btn.textContent='⛶ Expand';document.body.style.overflow='';}
  else{panel.classList.add('expanded');btn.textContent='✕ Exit Full';document.body.style.overflow='hidden';panel.scrollTop=0;}
}

function onSearch(){PAGE=1;applyRender()}

function applyRender(){
  if(!D||!ACTIVE) return;
  var rows=FD[ACTIVE]||[];
  var cols=getSortedCols(D.columns);
  var q=(document.getElementById('search-input').value||'').toLowerCase().trim();
  var filtered=rows;
  if(q){
    filtered=[];
    for(var i=0;i<rows.length;i++){
      var m=false;
      for(var j=0;j<cols.length;j++){if((rows[i][cols[j]]||'').toString().toLowerCase().indexOf(q)!==-1){m=true;break}}
      if(m)filtered.push(rows[i]);
    }
  }
  if(SORT_COL){
    filtered=filtered.slice().sort(function(a,b){
      var va=(a[SORT_COL]||'').toString().toLowerCase(),vb=(b[SORT_COL]||'').toString().toLowerCase();
      return SORT_DIR==='asc'?(va<vb?-1:va>vb?1:0):(va>vb?-1:va<vb?1:0);
    });
  }
  FILTERED=filtered; renderTable(cols);
}

function renderTable(cols){
  var total=FILTERED.length,pages=Math.max(1,Math.ceil(total/PAGE_SZ));
  if(PAGE>pages)PAGE=pages;
  var paged=FILTERED.slice((PAGE-1)*PAGE_SZ,PAGE*PAGE_SZ);
  document.getElementById('detail-sub').textContent=total+' record'+(total!==1?'s':'');
  var hh='<tr><th>#</th>';
  cols.forEach(function(c){
    hh+='<th onclick="sortBy(\''+ea(c)+'\')" title="'+ea(c)+'">'+esc(c)+(SORT_COL===c?(SORT_DIR==='asc'?' ↑':' ↓'):'')+'</th>';
  });
  hh+='</tr>';
  document.getElementById('tbl-head').innerHTML=hh;
  var bh='';
  if(!paged.length){
    bh='<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No records match filters</td></tr>';
  } else {
    paged.forEach(function(r,i){
      bh+='<tr><td class="row-num">'+((PAGE-1)*PAGE_SZ+i+1)+'</td>';
      cols.forEach(function(c){
        var v=(r[c]||'').toString();
        if(D.status_col&&c===D.status_col) bh+='<td>'+mkBadge(v)+'</td>';
        else if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT') bh+='<td style="font-weight:700;font-family:var(--font);color:var(--blue-d)">'+esc(v)+'</td>';
        else if(c==='TAT_SCENARIO') bh+='<td>'+mkScenarioBadge(v)+'</td>';
        else bh+='<td title="'+ea(v)+'">'+esc(v)+'</td>';
      });
      bh+='</tr>';
    });
  }
  document.getElementById('tbl-body').innerHTML=bh;
  document.getElementById('tbl-pg').innerHTML=pages>1?mkPg(PAGE,pages,'mainGoPage'):'';
}

function sortBy(col){SORT_COL===col?(SORT_DIR=SORT_DIR==='asc'?'desc':'asc'):(SORT_COL=col,SORT_DIR='asc');PAGE=1;applyRender()}
function mainGoPage(p){PAGE=p;applyRender()}
function exportCSV(){
  if(!D||!ACTIVE) return;
  var cols=getSortedCols(D.columns);
  var lines=[cols.join(',')];
  FILTERED.forEach(function(r){lines.push(cols.map(function(c){return'"'+(r[c]||'').toString().replace(/"/g,'""')+'"'}).join(','))});
  dlCsv((LBL[ACTIVE]||ACTIVE).replace(/\s+/g,'_')+(F_CITY?'_'+F_CITY:'')+(F_FROM?'_'+F_FROM:'')+'.csv',lines.join('\n'));
}

/* ═══════════════════════════ ANALYTICS PAGE ══════════════════════════════ */
/* ═══════════════════════════════════════════════════════════════
   ANALYTICS PAGE — updated buildAnalytics()
   Changes to TAT Distribution chart:
   • Value label on top of every bar
   • Click bar → cumulative Σ up to that bucket
   • Click same bar again or empty area → reset
   Everything else (type pie, label map) unchanged.
   ═══════════════════════════════════════════════════════════════ */

/* ── cumulative state ── */
var _an_origTbV      = [];
var _an_origTbL      = [];
var _an_tatSelIdx    = -1;
var _an_tatBktColors = [
  'rgba(22,163,74,.8)',
  'rgba(22,163,74,.7)',
  'rgba(217,119,6,.7)',
  'rgba(217,119,6,.8)',
  'rgba(200,16,46,.7)',
  'rgba(200,16,46,.8)',
  'rgba(155,11,33,.9)'
];

function _an_updateCumulative(){
  var cumVals = [];
  var sum = 0;
  for(var i = 0; i < _an_origTbV.length; i++){
    if(i <= _an_tatSelIdx){
      sum += _an_origTbV[i];
      cumVals.push(sum);
    } else {
      cumVals.push(null);
    }
  }
  var ch = CHARTS['tat-dist'];
  if(!ch) return;
  ch.data.datasets[0].data = cumVals;
  ch.data.datasets[0].backgroundColor = _an_tatBktColors.map(function(c, i){
    return i <= _an_tatSelIdx ? c : 'rgba(180,180,180,0.2)';
  });
  ch.update();

  var hint = document.getElementById('an-tat-hint');
  if(hint){
    var cumTotal = _an_origTbV.slice(0, _an_tatSelIdx+1).reduce(function(a,b){return a+b;}, 0);
    hint.textContent = 'Cumulative Σ'+cumTotal+' cases up to "'+_an_origTbL[_an_tatSelIdx]+'" — click same bar or empty area to reset';
  }
}

function _an_resetTatChart(){
  _an_tatSelIdx = -1;
  var ch = CHARTS['tat-dist'];
  if(!ch) return;
  ch.data.datasets[0].data            = _an_origTbV.slice();
  ch.data.datasets[0].backgroundColor = _an_tatBktColors.slice();
  ch.update();

  var hint = document.getElementById('an-tat-hint');
  if(hint) hint.textContent = 'Click a bar to see cumulative total up to that bucket';
}

function buildAnalytics(){

  /* ── LABEL MAP (unchanged) ── */
  var LABEL_MAP = {
    'CL Issued Directly'      : 'Non Discrepant',
    'CL ISSUED DIRECTLY'      : 'Non Discrepant',
    'CL ISSUED AFTER CG'      : 'Cleared via Complaince',
    'CL Issued After CG'      : 'Cleared via Complaince',
    'CL ISSUED AFTER TPC'     : 'Cleared via TPC',
    'CL Issued After TPC'     : 'Cleared via TPC',
    'CL ISSUED AFTER TPC/CG'  : 'Cleared via TPC & Complaince',
    'CL Issued After TPC/CG'  : 'Cleared via TPC & Complaince'
  };

  /* ── TAT buckets ── */
  var tb = D.analytics.tat_buckets, tbL = [], tbV = [];
  for(var k in tb){
    if(tb.hasOwnProperty(k)){ tbL.push(k); tbV.push(tb[k]); }
  }

  /* save originals */
  _an_origTbV   = tbV.slice();
  _an_origTbL   = tbL.slice();
  _an_tatSelIdx = -1;

  /* inject hint element once, right after the chart canvas */
  if(!document.getElementById('an-tat-hint')){
    var hintEl = document.createElement('div');
    hintEl.id  = 'an-tat-hint';
    hintEl.style.cssText = 'font-size:11px;color:#9AA0B8;text-align:center;margin-top:6px';
    var cvs = document.getElementById('chart-tat-dist');
    if(cvs) cvs.parentNode.insertBefore(hintEl, cvs.nextSibling);
  }
  document.getElementById('an-tat-hint').textContent =
    'Click a bar to see cumulative total up to that bucket';

  dch('tat-dist');

  CHARTS['tat-dist'] = new Chart(
    document.getElementById('chart-tat-dist'),
    {
      type: 'bar',
      data: {
        labels  : tbL,
        datasets: [{
          label          : 'Cases',
          data           : tbV.slice(),
          backgroundColor: _an_tatBktColors.slice(),
          borderRadius   : 5,
          borderSkipped  : false
        }]
      },
      options: {
        responsive         : true,
        maintainAspectRatio: false,

        layout: { padding: { top: 22 } },   /* headroom for value labels */

        plugins: {
          legend: { display: false },

          /* ── value on top of every bar ── */
          datalabels: {
            anchor   : 'end',
            align    : 'end',
            offset   : -2,
            font     : { weight: '700', size: 11 },
            color    : '#5A6280',
            formatter: function(value){
              if(value === null || value === 0) return '';
              return _an_tatSelIdx !== -1 ? 'Σ'+value : String(value);
            }
          },

          tooltip: {
            callbacks: {
              label: function(ctx){
                var tot = _an_origTbV.reduce(function(a,b){return a+b;}, 0) || 1;
                var raw = _an_origTbV[ctx.dataIndex];
                return ' '+raw+' cases ('+(raw/tot*100).toFixed(1)+'%)';
              }
            }
          }
        },

        onClick: function(evt, elements){
          if(!elements.length){
            _an_resetTatChart();
            return;
          }
          var idx = elements[0].index;
          if(_an_tatSelIdx === idx){
            _an_resetTatChart();
          } else {
            _an_tatSelIdx = idx;
            _an_updateCumulative();
          }
        },

        scales: {
          x: {
            grid : { display: false },
            ticks: { font:{ size:10 }, color:'#9AA0B8' }
          },
          y: {
            grid : { color:'#E2E5EE' },
            ticks: { font:{ size:11 }, color:'#9AA0B8' },
            grace: '15%'
          }
        }
      }
    }
  );

  /* ── Case Type Breakdown (unchanged) ── */
  var tdMap = {};
  (D.datasets.total || []).forEach(function(r){
    var t = (r.TYPE || r.type || '').toString().trim();
    if(!t) return;
    if(t.toLowerCase() === 'fresh')        t = 'Fresh';
    else if(t.toLowerCase() === 'revalidation') t = 'Revalidation';
    tdMap[t] = (tdMap[t] || 0) + 1;
  });
  var tdL = Object.keys(tdMap);
  var tdV = tdL.map(function(k){ return tdMap[k]; });

  dch('type');

  if(tdL.length > 0){
    CHARTS['type'] = new Chart(
      document.getElementById('chart-type'),
      {
        type: 'pie',
        data: {
          labels  : tdL,
          datasets: [{
            data           : tdV,
            backgroundColor: COLORS,
            borderWidth    : 2,
            borderColor    : '#fff'
          }]
        },
        options: {
          responsive         : true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels  : { font:{ size:11 }, padding:10, color:'#5A6280' }
            }
          }
        }
      }
    );
  } else {
    document.getElementById('chart-type').parentElement.innerHTML =
      '<div class="empty-state">No TYPE column found</div>';
  }
}
function runCompare(){

  if(!D) return;

  /* ── LABEL MAP ── */
  var LABEL_MAP = {
    'CL Issued Directly'      : 'Non Discrepant',
    'CL ISSUED DIRECTLY'      : 'Non Discrepant',

    'CL ISSUED AFTER CG'      : 'Cleared via Complaince',
    'CL Issued After CG'      : 'Cleared via Complaince',

    'CL ISSUED AFTER TPC'     : 'Cleared via TPC',
    'CL Issued After TPC'     : 'Cleared via TPC',

    'CL ISSUED AFTER TPC/CG'  : 'Cleared via TPC & Complaince',
    'CL Issued After TPC/CG'  : 'Cleared via TPC & Complaince',

    '' : 'HOLD',
    'UNKNOWN':'HOLD'
  };

  var pK=document.getElementById('sel-primary').value,
      cK=document.getElementById('sel-compare').value;

  var pC=D.counts[pK]||0,
      cC=cK!=='none'?(D.counts[cK]||0):0;

  document.getElementById('cs-la').textContent =
    LABEL_MAP[LBL[pK]] || LBL[pK] || pK;

  document.getElementById('cs-lb').textContent =
    cK!=='none'
      ? (LABEL_MAP[LBL[cK]] || LBL[cK] || cK)
      : '—';

  document.getElementById('cs-va').textContent = pC;
  document.getElementById('cs-vb').textContent = cK!=='none' ? cC : '—';

  dch('cmp-bar');

  var bL=[
    LABEL_MAP[LBL[pK]] || LBL[pK] || pK
  ];

  var bD=[pC];
  var bC=[COLORS[0]];

  if(cK!=='none'){
    bL.push(
      LABEL_MAP[LBL[cK]] || LBL[cK] || cK
    );

    bD.push(cC);
    bC.push(COLORS[1]);
  }

  CHARTS['cmp-bar']=new Chart(
    document.getElementById('chart-cmp-bar'),
    {
      type:'bar',
      data:{
        labels:bL,
        datasets:[{
          label:'Count',
          data:bD,
          backgroundColor:bC,
          borderRadius:8,
          borderSkipped:false
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        plugins:{legend:{display:false}},
        scales:{
          x:{
            grid:{display:false},
            ticks:{font:{size:12},color:'#5A6280'}
          },
          y:{
            grid:{color:'#E2E5EE'},
            ticks:{font:{size:11},color:'#9AA0B8'}
          }
        }
      }
    }
  );

  var dist=D.analytics.ia_dist,dK=[],dV=[];

  for(var k in dist){
    if(dist.hasOwnProperty(k)){

      /* rename labels */
      dK.push(LABEL_MAP[k] || k);

      dV.push(dist[k]);
    }
  }

  dch('cmp-donut');

  CHARTS['cmp-donut']=new Chart(
    document.getElementById('chart-cmp-donut'),
    {
      type:'doughnut',
      data:{
        labels:dK,
        datasets:[{
          data:dV,
          backgroundColor:COLORS,
          borderWidth:2,
          borderColor:'#fff',
          hoverOffset:6
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        cutout:'60%',
        plugins:{
          legend:{
            position:'bottom',
            labels:{
              font:{size:11},
              padding:10,
              color:'#5A6280'
            }
          }
        }
      }
    }
  );
}


/* ═══════════════════════════ CLEARED PAGE ════════════════════════════════ */

var CL_FILTER = 'all'; // 'all' | 'h1only' | 'h2only' | 'both' | 'direct'

/* ── helper: classify each cleared row ── */
function classifyCleared(r){
  var h1 = D.hold1_col  ? String(r[D.hold1_col]  ||'').trim() : '';
  var h2 = D.hold2_col  ? String(r[D.hold2_col]  ||'').trim() : '';
  var pv = D.psu_col    ? String(r[D.psu_col]    ||'').trim().toUpperCase() : '';
  var hasH1 = h1 !== '' && h1.toLowerCase() !== 'nan';
  var hasH2 = h2 !== '' && h2.toLowerCase() !== 'nan';
  var isDirect = pv.indexOf('CL ISSUED DIRECTLY') !== -1;

  if(isDirect)          return 'direct';
  if(hasH1 && hasH2)    return 'both';
  if(pv.includes('RESOLVED BY FIFI') || pv.includes('ARRANGED BY FIFI')) return 'fifi';
  if(pv === 'CL ISSUED AFTER FIFI/CG')   return 'fifi_cg';
  if(hasH1)             return 'h1only';
  if(hasH2)             return 'h2only';
  return 'other';
}

/* ── helper: get TAT minutes for a row ── */
function getClTatMins(r){
  if(window.D && D.tat_col){
    var v = parseFloat(r[D.tat_col]||'');
    if(!isNaN(v)) return v;
  }
  // fallback to computed emp_tat string
  var emp = getNumTat ? getNumTat(r['EMPLOYEE_TAT']) : null;
  return emp;
}

/* ── helper: TAT bucket label ── */
function clTatBkt(m){
  if(m===null||m===undefined) return null;
  if(m<=15)  return '0–15 min';
  if(m<=30)  return '16–30 min';
  if(m<=45)  return '31–45 min';
  if(m<=60)  return '46–60 min';
  if(m<=90)  return '61–90 min';
  return '>90 min';
}
var CL_TAT_BKT_ORDER = ['0–15 min','16–30 min','31–45 min','46–60 min','61–90 min','>90 min'];
var CL_TAT_BKT_COLORS = [
  'rgba(22,163,74,.85)',
  'rgba(22,163,74,.65)',
  'rgba(217,119,6,.75)',
  'rgba(217,119,6,.9)',
  'rgba(200,16,46,.7)',
  'rgba(155,11,33,.9)',
];

/* ── filter rows by CL_FILTER ── */
function applyClFilter(rows){
  if(CL_FILTER === 'all')    return rows;
  return rows.filter(function(r){ return classifyCleared(r) === CL_FILTER; });
}

/* ════════════════════════════════════════════════════════════════
   BUILD CLEARED PAGE
════════════════════════════════════════════════════════════════ */

/* ── cumulative state for TAT chart ── */
var _cl_origBktVals   = [];
var _cl_origBktLabels = [];
var _cl_tatSelectedIdx = -1;

/* ── RENAMED filter button definitions (single source of truth) ── */
var CL_FILTER_BTNS = [
  { key:'all',    lbl:'All Cleared',                  color:'var(--green)' },
  { key:'direct', lbl:'Non Discrepant Cases',         color:'var(--teal)'  },
  { key:'fifi',    lbl:'Resolved by FIFI',               color:'var(--navy)'   },
  { key:'fifi_cg', lbl:'Resolved by FIFI/CG',            color:'var(--purple)' },
  { key:'h1only', lbl:'Cleared via TPC',              color:'var(--amber)' },
  { key:'h2only', lbl:'Cleared via Compliance',               color:'var(--blue)'  },
  { key:'both',   lbl:'Cleared via TPC &amp; Compliance',     color:'var(--red)'   },
];


/* ─────────────────────────────────────────────────────────────
   Cumulative helpers for TAT chart
   ───────────────────────────────────────────────────────────── */
function _cl_updateCumulative(){
  var cumVals = [];
  var sum = 0;
  for(var i = 0; i < _cl_origBktVals.length; i++){
    if(i <= _cl_tatSelectedIdx){
      sum += _cl_origBktVals[i];
      cumVals.push(sum);
    } else {
      cumVals.push(null);
    }
  }
  var ch = CHARTS['cl-tat-bkt'];
  if(!ch) return;

  /* dim bars after selection */
  var bcs = (CL_TAT_BKT_COLORS || []).map(function(c, i){
    return i <= _cl_tatSelectedIdx ? c : 'rgba(180,180,180,0.2)';
  });
  ch.data.datasets[0].data            = cumVals;
  ch.data.datasets[0].backgroundColor = bcs;
  ch.update();

  /* update sub label */
  var sub = document.getElementById('cl-tat-chart-sub');
  if(sub){
    var cumTotal = _cl_origBktVals.slice(0, _cl_tatSelectedIdx+1).reduce(function(a,b){return a+b;},0);
    sub.textContent = 'Cumulative Σ' + cumTotal + ' cases up to "'
      + _cl_origBktLabels[_cl_tatSelectedIdx] + '" — click same bar or empty area to reset';
  }
}

function _cl_resetTatChart(){
  _cl_tatSelectedIdx = -1;
  var ch = CHARTS['cl-tat-bkt'];
  if(!ch) return;
  ch.data.datasets[0].data            = _cl_origBktVals.slice();
  ch.data.datasets[0].backgroundColor = CL_TAT_BKT_COLORS || [];
  ch.update();
}

/* ─────────────────────────────────────────────────────────────
   Cleared Page
   ───────────────────────────────────────────────────────────── */
function buildClearedPage(){
  var clearedRows = D.datasets.cleared || [];

  /* pre-attach classification */
  clearedRows.forEach(function(r){
    r._cl_type = classifyCleared(r);
  });

  /* counts per type */
  var counts = {
    all:clearedRows.length,
    h1only:0,
    h2only:0,
    both:0,
    direct:0,
    fifi    : 0,   // ← new
    fifi_cg : 0, 
    cl_cg:0,
    cl_fifi_vg:0,
    cl_tpc:0,
    cl_tpc_cg:0,
    other:0
  };

  clearedRows.forEach(function(r){
    counts[r._cl_type]++;
  });

  document.getElementById('cleared-count-chip').textContent =
    clearedRows.length + ' cleared cases';

  /* ── LABEL RENAME MAP ── */
  var LABEL_MAP = {
    'CL Issued Directly'      : 'Non Discrepant',
    'CL ISSUED DIRECTLY'      : 'Non Discrepant',

    'CL ISSUED AFTER CG'      : 'Cleared via Complaince',
    'CL Issued After CG'      : 'Cleared via Complaince',

    'CL ISSUED AFTER TPC'     : 'Cleared via TPC',
    'CL Issued After TPC'     : 'Cleared via TPC',

    'CL ISSUED AFTER TPC/CG'  : 'Cleared via TPC & Complaince',
    'CL Issued After TPC/CG'  : 'Cleared via TPC & Complaince'
  };

  /* ── PSU remarks donut + bars ── */
  var dist = D.analytics.psu_cleared_dist,
      labels = [],
      vals = [];

  for(var k in dist){
    if(dist.hasOwnProperty(k)){
      labels.push(LABEL_MAP[k] || k);
      vals.push(dist[k]);
    }
  }

  var total = vals.reduce(function(a,b){ return a+b; },0) || 1;

  dch('cl-donut');

  CHARTS['cl-donut'] = new Chart(
    document.getElementById('chart-cl-donut'),
    {
      type:'doughnut',
      data:{
        labels:labels.slice(0,10),
        datasets:[{
          data:vals.slice(0,10),
          backgroundColor:COLORS,
          borderWidth:2,
          borderColor:'#fff',
          hoverOffset:6
        }]
      },
      options:{
        responsive:true,
        maintainAspectRatio:false,
        cutout:'52%',
        plugins:{
          legend:{
            position:'bottom',
            labels:{
              font:{size:10},
              padding:8,
              color:'#5A6280',
              boxWidth:12
            }
          }
        }
      }
    }
  );

  var maxVal = Math.max.apply(null,vals) || 1;
  var barsHtml = '';

  for(var d = 0; d < labels.length; d++){
    var v = vals[d];
    var pct  = (v/maxVal*100).toFixed(1);
    var pctT = (v/total*100).toFixed(1);

    var short =
      labels[d].length > 24
        ? labels[d].slice(0,24)+'…'
        : labels[d];

    barsHtml +=
      '<div class="dbar-row">'
      + '<span class="dbar-lbl" title="'+esc(labels[d])+'">'
      + esc(short)
      + '</span>'
      + '<div class="dbar-track">'
      + '<div class="dbar-fill green" style="width:'+pct+'%">'
      + '<span class="dbar-cnt">'+v+'</span>'
      + '</div></div>'
      + '<span class="dbar-pct">'+pctT+'%</span>'
      + '</div>';
  }

  document.getElementById('cl-bars').innerHTML =
    barsHtml || '<div class="empty-state">No PSU Remarks data</div>';

  /* ── TAT chart ── */
  _cl_tatSelectedIdx = -1;
  renderClTatChart(clearedRows, CL_FILTER);

  /* ── filter buttons ── */
  var fbHtml =
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:1rem">';

  CL_FILTER_BTNS.forEach(function(fb){

    var active = CL_FILTER === fb.key;
    var cnt    = counts[fb.key] || 0;

    /* rename buttons */
    var btnLabel = fb.lbl;

    if(btnLabel === 'CL Issued Directly'){
      btnLabel = 'Non Discrepant';
    }
    else if(btnLabel === 'CL ISSUED AFTER CG'){
      btnLabel = 'Cleared via Complaince';
    }
    else if(btnLabel === 'CL ISSUED AFTER TPC'){
      btnLabel = 'Cleared via TPC';
    }
    else if(btnLabel === 'CL ISSUED AFTER TPC/CG'){
      btnLabel = 'Cleared via TPC & Complaince';
    }

    fbHtml +=
      '<button id="cl-fb-'+fb.key+'" onclick="setCLFilter(\''+fb.key+'\')" '
      + 'style="height:34px;padding:0 14px;border-radius:99px;'
      + 'font-size:12px;font-weight:600;cursor:pointer;'
      + 'border:1.5px solid '+(active?fb.color:'var(--border2)')+';'
      + 'background:'+(active?fb.color:'var(--surface2)')+';'
      + 'color:'+(active?'#fff':'var(--text2)')+';">'
      + btnLabel
      + ' <span style="font-family:var(--mono);font-size:11px">'
      + '('+cnt+')</span>'
      + '</button>';
  });

  fbHtml += '</div>';

  var fbEl = document.getElementById('cl-filter-btns');

  if(fbEl) fbEl.innerHTML = fbHtml;

  CL_F = clearedRows;
  CL_P = 1;

  renderClTable();
}



/* ─────────────────────────────────────────────────────────────
   setCLFilter — renamed labels
   ───────────────────────────────────────────────────────────── */
function setCLFilter(key){
  CL_FILTER = key;
  var clearedRows = D.datasets.cleared || [];

  /* re-render TAT chart */
  _cl_tatSelectedIdx = -1;
  renderClTatChart(clearedRows, key);

  /* recount */
  var counts = {all:clearedRows.length, h1only:0, h2only:0, both:0, direct:0, fifi    : 0, fifi_cg : 0, other:0};
  clearedRows.forEach(function(r){
    counts[r._cl_type || classifyCleared(r)]++;
  });

  /* update button styles */
  CL_FILTER_BTNS.forEach(function(fb){
    var btn = document.getElementById('cl-fb-'+fb.key);
    if(!btn) return;
    var active = CL_FILTER === fb.key;
    btn.style.border     = '1.5px solid '+(active?fb.color:'var(--border2)');
    btn.style.background = active ? fb.color : 'var(--surface2)';
    btn.style.color      = active ? '#fff' : 'var(--text2)';
    btn.innerHTML = fb.lbl
      + ' <span style="font-family:var(--mono);font-size:11px">('+( counts[fb.key]||0)+')</span>';
  });

  CL_F = clearedRows;
  CL_P = 1;
  var si = document.getElementById('cl-search');
  if(si) si.value = '';
  renderClTable();
}

/* ─────────────────────────────────────────────────────────────
   renderClTatChart — value labels on bars + cumulative click
   ───────────────────────────────────────────────────────────── */
function renderClTatChart(clearedRows, filterKey){
  var filtered = applyClFilter(clearedRows.map(function(r){
    if(!r._cl_type) r._cl_type = classifyCleared(r);
    return r;
  })).filter(function(r){
    return getClTatMins(r) !== null;
  });

  /* build bucket counts */
  var bktMap = {};
  CL_TAT_BKT_ORDER.forEach(function(b){ bktMap[b] = 0; });
  filtered.forEach(function(r){
    var b = clTatBkt(getClTatMins(r));
    if(b) bktMap[b]++;
  });
  var bktVals = CL_TAT_BKT_ORDER.map(function(b){ return bktMap[b]; });

  /* save originals for cumulative */
  _cl_origBktVals   = bktVals.slice();
  _cl_origBktLabels = CL_TAT_BKT_ORDER.slice();
  _cl_tatSelectedIdx = -1;

  /* title map with renamed labels */
  var titleMap = {
    all    : 'All Cleared Cases',
    direct : 'Non Discrepant Cases',
    fifi    : 'Resolved by FIFI',        // ← new
    fifi_cg : 'Resolved by FIFI/CG',     // ← new
    h1only : 'Cleared via TPC',
    h2only : 'Cleared via Compliance',
    both   : 'Cleared via TPC & Compliance',
  };

  dch('cl-tat-bkt');
  var ctx = document.getElementById('chart-cl-tat-bkt');
  if(!ctx) return;

  CHARTS['cl-tat-bkt'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels  : CL_TAT_BKT_ORDER,
      datasets: [{
        label          : titleMap[filterKey] || 'Cases',
        data           : bktVals.slice(),
        backgroundColor: CL_TAT_BKT_COLORS,
        borderRadius   : 5,
        borderSkipped  : false,
      }]
    },
    options: {
      responsive         : true,
      maintainAspectRatio: false,

      layout: { padding: { top: 22 } },   /* room for value labels */

      plugins: {
        legend: { display: false },

        /* ── value on top of every bar ── */
        datalabels: {
          anchor   : 'end',
          align    : 'end',
          offset   : -2,
          font     : { weight: '700', size: 11 },
          color    : '#5A6280',
          formatter: function(value){
            if(value === null || value === 0) return '';
            return _cl_tatSelectedIdx !== -1 ? 'Σ'+value : String(value);
          }
        },

        tooltip: {
          callbacks: {
            label: function(ctx){
              var tot = _cl_origBktVals.reduce(function(a,b){return a+b;},0) || 1;
              var raw = _cl_origBktVals[ctx.dataIndex];
              return ' '+raw+' cases ('+(raw/tot*100).toFixed(1)+'%)';
            }
          }
        }
      },

      onClick: function(evt, elements){
        if(!elements.length){
          _cl_resetTatChart();
          /* restore sub label */
          var sub = document.getElementById('cl-tat-chart-sub');
          if(sub){
            var tot = _cl_origBktVals.reduce(function(a,b){return a+b;},0);
            sub.textContent = tot+' cases with TAT data · '+(titleMap[filterKey]||'All');
          }
          return;
        }
        var idx = elements[0].index;

        if(_cl_tatSelectedIdx === idx){
          /* same bar → reset */
          _cl_resetTatChart();
          var sub2 = document.getElementById('cl-tat-chart-sub');
          if(sub2){
            var tot2 = _cl_origBktVals.reduce(function(a,b){return a+b;},0);
            sub2.textContent = tot2+' cases with TAT data · '+(titleMap[filterKey]||'All');
          }
        } else {
          _cl_tatSelectedIdx = idx;
          _cl_updateCumulative();
        }
      },

      scales: {
        x: {
          grid : { display: false },
          ticks: { font:{ size:10 }, color:'#9AA0B8' }
        },
        y: {
          grid : { color:'rgba(200,200,200,.25)' },
          ticks: { font:{ size:11 }, color:'#9AA0B8' },
          beginAtZero: true,
          grace: '15%'
        }
      }
    }
  });

  /* sub label */
  var sub = document.getElementById('cl-tat-chart-sub');
  if(sub){
    var tot = bktVals.reduce(function(a,b){return a+b;},0);
    sub.textContent = tot+' cases with TAT data · '+(titleMap[filterKey]||'All')
      +' — click a bar for cumulative total';
  }
}

/* ─────────────────────────────────────────────────────────────
   renderClTable — renamed type labels in CL_HOLD_TYPE column
   ───────────────────────────────────────────────────────────── */
function getNumTat(v){
  if(v == null) return null;
  if(typeof v === 'number') return v;
  v = String(v).trim().toLowerCase();
  if(!v || v === 'nan') return null;
  var hm = v.match(/(\d+)h\s*(\d+)m/i);
  if(hm) return (parseInt(hm[1])*60)+parseInt(hm[2]);
  var m = v.match(/(\d+)m/i);
  if(m) return parseInt(m[1]);
  var n = parseFloat(v);
  return isNaN(n) ? null : n;
}

function renderClTable(){
  var allRows  = CL_F || [];
  var filtered = applyClFilter(allRows.map(function(r){
    if(!r._cl_type) r._cl_type = classifyCleared(r);
    return r;
  }));

  /* search */
  var q = (document.getElementById('cl-search').value||'').toLowerCase().trim();
  if(q){
    filtered = filtered.filter(function(r){
      return D.columns.some(function(c){
        return (r[c]||'').toString().toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  var cols  = getSortedCols(D.columns);
  var EXTRA = ['CL_HOLD_TYPE','CL_HOLD_TAT'];
  EXTRA.forEach(function(c){ if(cols.indexOf(c)===-1) cols.push(c); });

  var total = filtered.length;
  var pages = Math.max(1, Math.ceil(total/PAGE_SZ));
  if(CL_P > pages) CL_P = pages;
  var paged = filtered.slice((CL_P-1)*PAGE_SZ, CL_P*PAGE_SZ);

  /* header */
  var hh = '<tr><th>#</th>';
  cols.forEach(function(c){ hh += '<th title="'+ea(c)+'">'+esc(c)+'</th>'; });
  hh += '</tr>';
  document.getElementById('cl-tbl-head').innerHTML = hh;

  /* sub label — use renamed filter name */
  var filterNameMap = {
    all   : 'All Cleared',
    direct: 'Non Discrepant',
    fifi    : 'Resolved by FIFI',        // ← new
    fifi_cg : 'Resolved by FIFI/CG',
    h1only: 'Cleared via TPC',
    h2only: 'Cleared via Compliance',
    both  : 'Cleared via TPC & Compliance',
  };
  var sub = document.getElementById('cl-tbl-sub');
  if(sub) sub.textContent = total+' record'+(total!==1?'s':'')+' · '+(filterNameMap[CL_FILTER]||CL_FILTER);

  /* ── renamed type labels for CL_HOLD_TYPE column ── */
  var typeLabel = {
    direct : 'Non Discrepant',
    fifi    : 'Resolved by FIFI',        // ← new
    fifi_cg : 'Resolved by FIFI/CG',
    h1only : 'Cleared via TPC',
    h2only : 'Cleared via Compliance',
    both   : 'TPC & Compliance',
    other  : 'Other'
  };
  var typeColor = {
    direct : 'var(--teal-d)',
    fifi    : 'var(--navy)',              // ← new
    fifi_cg : 'var(--purple)',
    h1only : 'var(--amber-d)',
    h2only : 'var(--blue-d)',
    both   : 'var(--red)',
    other  : 'var(--text3)'
  };

  var bh = '';
  if(!paged.length){
    bh = '<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No records match filter</td></tr>';
  } else {
    paged.forEach(function(r, i){
      bh += '<tr><td class="row-num">'+((CL_P-1)*PAGE_SZ+i+1)+'</td>';
      cols.forEach(function(c){

        /* ── computed: CL_HOLD_TYPE ── */
        if(c === 'CL_HOLD_TYPE'){
          var typ = r._cl_type || 'other';
          bh += '<td><span style="display:inline-block;padding:2px 9px;border-radius:99px;'
              + 'font-size:11px;font-weight:700;background:var(--surface2);color:'+typeColor[typ]+';'
              + 'border:1px solid '+(typeColor[typ]||'#ccc')+'">'
              + (typeLabel[typ]||typ)+'</span></td>';
          return;
        }

        /* ── computed: CL_HOLD_TAT ── */
        if(c === 'CL_HOLD_TAT'){
          var tat = calcDeptHoldTAT(r);
          var mins = tat.holdMins;
          if(mins === null){
            var raw = getClTatMins(r);
            bh += '<td style="color:var(--text3);font-size:11px">'+(raw!==null?raw+'m':'—')+'</td>';
          } else {
            bh += '<td><span class="tat-pill '+tatPillCls(mins)+'">'+minsToHM(mins)+'</span></td>';
          }
          return;
        }

        /* ── standard columns ── */
        var v = (r[c]||'').toString();
        if(D.ia_col && c === D.ia_col){
          bh += '<td>'+mkBadge(v)+'</td>';
        } else if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT'){
          var mn = typeof getNumTat==='function' ? getNumTat(v) : null;
          bh += '<td><span class="tat-pill '+tatPillCls(mn)+'">'+esc(v||'—')+'</span></td>';
        } else if(c==='TAT_SCENARIO'){
          bh += '<td>'+mkScenarioBadge(v)+'</td>';
        } else if(D.tat_col && c===D.tat_col){
          var t = parseFloat(v);
          bh += '<td><span class="tat-pill '+(isNaN(t)?'':tatPillCls(t))+'">'+(isNaN(t)?esc(v):t+'m')+'</span></td>';
        } else {
          bh += '<td title="'+ea(v)+'">'+esc(v)+'</td>';
        }
      });
      bh += '</tr>';
    });
  }
  document.getElementById('cl-tbl-body').innerHTML = bh;
  document.getElementById('cl-tbl-pg').innerHTML = pages>1 ? mkPg(CL_P,pages,'clGoPage') : '';
}

function clGoPage(p){ CL_P=p; renderClTable(); }
function clSearch(){ CL_P=1; renderClTable(); }


function exportClCSV(){
  if(!D) return;
  var cols = getSortedCols(D.columns);
  var rows = applyClFilter((CL_F||[]).map(function(r){
    if(!r._cl_type) r._cl_type = classifyCleared(r);
    return r;
  }));
  var lines = [cols.join(',')];
  rows.forEach(function(r){
    lines.push(cols.map(function(c){
      return '"'+(r[c]||'').toString().replace(/"/g,'""')+'"';
    }).join(','));
  });
  dlCsv('Cleared_Cases_'+(CL_FILTER||'all')+'.csv', lines.join('\n'));
}

function clSearch(){
  var q=document.getElementById('cl-search').value.toLowerCase();
  var rows=D.datasets.cleared||[];
  CL_F=q?rows.filter(function(r){return D.columns.some(function(c){return(r[c]||'').toString().toLowerCase().indexOf(q)!==-1})}):rows;
  CL_P=1; renderClTable();
}
// function renderClTable(){
//   var cols=getSortedCols(D.columns),total=CL_F.length,pages=Math.max(1,Math.ceil(total/PAGE_SZ));
//   if(CL_P>pages)CL_P=pages;
//   var paged=CL_F.slice((CL_P-1)*PAGE_SZ,CL_P*PAGE_SZ);
//   var hh='<tr><th>#</th>';cols.forEach(function(c){hh+='<th>'+esc(c)+'</th>'});hh+='</tr>';
//   document.getElementById('cl-tbl-head').innerHTML=hh;
//   var bh='';
//   if(!paged.length){bh='<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No records</td></tr>'}
//   else paged.forEach(function(r,i){
//     bh+='<tr><td class="row-num">'+((CL_P-1)*PAGE_SZ+i+1)+'</td>';
//     cols.forEach(function(c){
//       var v=(r[c]||'').toString();
//       if(D.status_col&&c===D.status_col) bh+='<td>'+mkBadge(v)+'</td>';
//       else if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT') bh+='<td style="font-weight:700;font-family:var(--font);color:var(--blue-d)">'+esc(v)+'</td>';
//       else if(c==='TAT_SCENARIO') bh+='<td>'+mkScenarioBadge(v)+'</td>';
//       else bh+='<td>'+esc(v)+'</td>';
//     });
//     bh+='</tr>';
//   });
//   document.getElementById('cl-tbl-body').innerHTML=bh;
//   document.getElementById('cl-tbl-pg').innerHTML=pages>1?mkPg(CL_P,pages,'clGoPage'):'';
// }


function clGoPage(p){CL_P=p;renderClTable()}
function exportClCSV(){
  var cols=getSortedCols(D.columns),lines=[cols.join(',')];
  CL_F.forEach(function(r){lines.push(cols.map(function(c){return'"'+(r[c]||'').toString().replace(/"/g,'""')+'"'}).join(','))});
  dlCsv('Cleared_Cases.csv',lines.join('\n'));
}

/* ═══════════════════════════ DEPT PAGE ════════════════════════════════════ */
function buildDeptPage(){
  var holdRows = D.datasets.hold || [];
  document.getElementById('dept-chip').textContent = holdRows.length+' hold cases';

  /* ── pre-compute TAT for every hold row ── */
  holdRows.forEach(function(r){
    var t = calcDeptHoldTAT(r);
    r._dept_hold_mins = t.holdMins;
    r._dept_emp_mins  = t.empMins;
    r._dept_scenario  = t.scenario;
    r._dept_hold_str  = minsToHM(t.holdMins);
    r._dept_emp_str   = minsToHM(t.empMins);
  });

  /* ── TAT summary stats ── */
  var tatVals  = holdRows.map(function(r){return r._dept_hold_mins}).filter(function(v){return v!==null&&v>=0});
  var empVals  = holdRows.map(function(r){return r._dept_emp_mins}) .filter(function(v){return v!==null&&v>=0});
  var avgHold  = tatVals.length ? Math.round(tatVals.reduce(function(a,b){return a+b},0)/tatVals.length) : null;
  var avgEmp   = empVals.length ? Math.round(empVals.reduce(function(a,b){return a+b},0)/empVals.length) : null;
  var maxHold  = tatVals.length ? Math.max.apply(null,tatVals) : null;
  var minHold  = tatVals.length ? Math.min.apply(null,tatVals) : null;

  /* ── render TAT summary boxes ── */
  var boxes=[
    {icon:'⏱️', lbl:'Avg Hold TAT',   val:minsToHM(avgHold), sub:'PSU time − hold start',             col:'var(--amber-d)'},
    {icon:'👤', lbl:'Avg Emp TAT',    val:minsToHM(avgEmp),  sub:'Assign → hold start',               col:'var(--blue-d)'},
    {icon:'🔺', lbl:'Max Hold TAT',   val:minsToHM(maxHold), sub:'Longest wait time',                 col:'var(--red)'},
    {icon:'🔻', lbl:'Min Hold TAT',   val:minsToHM(minHold), sub:'Shortest wait time',                col:'var(--green-d)'},
    {icon:'📊', lbl:'With TAT Data',  val:tatVals.length,    sub:'of '+holdRows.length+' hold cases', col:'var(--navy,#003A8F)'},
  ];
  var boxHtml='<div class="tat-summary-grid" style="margin-bottom:1.5rem">';
  boxes.forEach(function(b){
    boxHtml+='<div class="tat-box">'
      +'<div class="tat-box-icon">'+b.icon+'</div>'
      +'<div class="tat-box-label">'+b.lbl+'</div>'
      +'<div class="tat-box-val" style="color:'+b.col+'">'+b.val+'</div>'
      +'<div class="tat-box-sub">'+b.sub+'</div></div>';
  });
  boxHtml+='</div>';

  /* ── scenario distribution ── */
  var scenMap={};
  holdRows.forEach(function(r){var s=r._dept_scenario||'UNKNOWN';scenMap[s]=(scenMap[s]||0)+1});
  var scenLabels={'ONE_HOLD_1ST':'TPC Hold Only','ONE_HOLD_2ND':'Compliance Hold Only','TWO_HOLDS':'Both Holds','INCOMPLETE':'No PSU Time','NO_HOLD_TIME':'No Hold Time'};
  var scenHtml='<div style="margin-bottom:1.5rem">';
  var scenTotal=holdRows.length||1;
  for(var sk in scenMap){
    if(!scenMap.hasOwnProperty(sk))continue;
    var pct=(scenMap[sk]/scenTotal*100).toFixed(1);
    scenHtml+='<div class="prog-row">'
      +'<span class="prog-lbl" style="width:140px">'+(scenLabels[sk]||sk)+'</span>'
      +'<div class="prog-track"><div class="prog-fill" style="width:'+pct+'%;background:var(--amber)"></div></div>'
      +'<span class="prog-val">'+scenMap[sk]+'</span>'
      +'<span style="font-size:11px;color:var(--text3);width:38px;text-align:right;font-family:var(--mono)">'+pct+'%</span>'
      +'</div>';
  }
  scenHtml+='</div>';

  /* ── inject TAT section into page ── */
  var tatSection=document.getElementById('dept-tat-section');
  if(tatSection){
    tatSection.innerHTML=
      '<div class="sec-hd" style="margin-top:.5rem">'
        +'<div><div class="sec-title" style="font-size:15px">Hold TAT Analysis</div>'
        +'<div class="sec-sub">Calculated: PSU Remarks Time − Hold Start Time</div></div>'
        +'<span class="chip chip-amber">Department Wait Time</span>'
      +'</div>'
      + boxHtml
      +'<div class="grid-2" style="margin-bottom:1.5rem">'
        +'<div class="card"><div class="card-hd"><div class="card-title">Hold TAT Distribution</div>'
          +'<span class="chip chip-amber">Buckets</span></div>'
          +'<div class="card-body"><div class="chart-wrap" style="height:240px"><canvas id="chart-dept-hold-tat"></canvas></div></div></div>'
        +'<div class="card"><div class="card-hd"><div class="card-title">Employee TAT Distribution</div>'
          +'<span class="chip chip-blue">Buckets</span></div>'
          +'<div class="card-body"><div class="chart-wrap" style="height:240px"><canvas id="chart-dept-emp-tat"></canvas></div></div></div>'
      +'</div>'
      +'<div class="card" style="margin-bottom:1.5rem">'
        +'<div class="card-hd"><div class="card-title">Hold TAT vs Employee TAT — Comparison</div>'
          +'<span class="chip chip-red">Side by side</span></div>'
        +'<div class="card-body"><div class="chart-wrap" style="height:240px"><canvas id="chart-dept-tat-cmp"></canvas></div></div>'
      +'</div>'
      +'<div class="sec-hd">'
        +'<div><div class="sec-title" style="font-size:15px">Hold Scenario Breakdown</div>'
        +'<div class="sec-sub">How many holds each case had</div></div>'
        +'<span class="chip chip-purple">Scenario</span>'
      +'</div>'
      + scenHtml;
  }

  /* ── TAT bucket data ── */
  var holdBkts={},empBkts={};
  TAT_BKT_ORDER.forEach(function(b){holdBkts[b]=0;empBkts[b]=0});
  holdRows.forEach(function(r){
    var b1=tatBucket(r._dept_hold_mins);if(b1)holdBkts[b1]++;
    var b2=tatBucket(r._dept_emp_mins); if(b2)empBkts[b2]++;
  });
  var bVals =TAT_BKT_ORDER.map(function(b){return holdBkts[b]});
  var eVals =TAT_BKT_ORDER.map(function(b){return empBkts[b]});

  /* ── render charts ── */
  function dch(id){var c=CHARTS[id];if(c){c.destroy();delete CHARTS[id]}}
  var chartOpts={responsive:true,maintainAspectRatio:false,
    plugins:{legend:{display:false}},
    scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#9AA0B8'}},
            y:{grid:{color:'rgba(200,200,200,.25)'},ticks:{font:{size:11},color:'#9AA0B8'},grace: '15%'}}};

  // Hold TAT buckets
  dch('dept-hold-tat');
  var c1=document.getElementById('chart-dept-hold-tat');
  if(c1)CHARTS['dept-hold-tat']=new Chart(c1,{type:'bar',
    data:{labels:TAT_BKT_ORDER,datasets:[{label:'Hold TAT',data:bVals,
      backgroundColor:['rgba(22,163,74,.8)','rgba(22,163,74,.7)','rgba(217,119,6,.8)','rgba(200,16,46,.7)','rgba(155,11,33,.9)'],
      borderRadius:5,borderSkipped:false}]},options:chartOpts});

  // Emp TAT buckets
  dch('dept-emp-tat');
  var c2=document.getElementById('chart-dept-emp-tat');
  if(c2)CHARTS['dept-emp-tat']=new Chart(c2,{type:'bar',
    data:{labels:TAT_BKT_ORDER,datasets:[{label:'Emp TAT',data:eVals,
      backgroundColor:['rgba(30,95,168,.8)','rgba(30,95,168,.7)','rgba(30,95,168,.6)','rgba(0,58,143,.7)','rgba(0,58,143,.9)'],
      borderRadius:5,borderSkipped:false}]},options:chartOpts});

  // Comparison side by side
  dch('dept-tat-cmp');
  var c3=document.getElementById('chart-dept-tat-cmp');
  if(c3)CHARTS['dept-tat-cmp']=new Chart(c3,{type:'bar',
    data:{labels:TAT_BKT_ORDER,datasets:[
      {label:'Hold TAT',data:bVals,backgroundColor:'rgba(217,119,6,.8)',borderRadius:4},
      {label:'Emp TAT', data:eVals,backgroundColor:'rgba(30,95,168,.7)',borderRadius:4},
    ]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:10,color:'#5A6280'}}},
      scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#9AA0B8'}},
              y:{grid:{color:'rgba(200,200,200,.25)'},ticks:{font:{size:11},color:'#9AA0B8'}}}}});

  /* ── hold reason charts ── */
  function buildDistSection(distObj,donutId,barsId,fillClass){
    var labels=[],vals=[];
    for(var k in distObj){if(distObj.hasOwnProperty(k)){labels.push(k);vals.push(distObj[k])}}
    var total=vals.reduce(function(a,b){return a+b},0)||1;
    dch(donutId);
    if(labels.length){
      CHARTS[donutId]=new Chart(document.getElementById('chart-'+donutId),{type:'doughnut',
        data:{labels:labels.slice(0,10),datasets:[{data:vals.slice(0,10),backgroundColor:['#C8102E','#1E5FA8','#16A34A','#D97706','#7C3AED','#0D9488','#E8293F','#B8860B','#2563EB','#9B0B21'],borderWidth:2,borderColor:'#fff',hoverOffset:6}]},
        options:{responsive:true,maintainAspectRatio:false,cutout:'52%',plugins:{legend:{position:'bottom',labels:{font:{size:10},padding:8,color:'#5A6280',boxWidth:12}}}}});
    } else {
      var el=document.getElementById('chart-'+donutId);
      if(el)el.parentElement.innerHTML='<div class="empty-state">No data</div>';
    }
    var maxVal=Math.max.apply(null,vals)||1;
    var html='';
    labels.forEach(function(lbl,d){
      var v=vals[d],pct=(v/maxVal*100).toFixed(1),pctT=(v/total*100).toFixed(1);
      var short=lbl.length>26?lbl.slice(0,26)+'…':lbl;
      html+='<div class="dbar-row"><span class="dbar-lbl" title="'+esc(lbl)+'">'+esc(short)+'</span>'
        +'<div class="dbar-track"><div class="dbar-fill '+fillClass+'" style="width:'+pct+'%"><span class="dbar-cnt">'+v+'</span></div></div>'
        +'<span class="dbar-pct">'+pctT+'%</span></div>';
    });
    document.getElementById(barsId).innerHTML=html||'<div class="empty-state">No data for this hold type</div>';
  }
  buildDistSection(D.analytics.hold1_dist,'h1-donut','h1-bars','');
  buildDistSection(D.analytics.hold2_dist,'h2-donut','h2-bars','blue');

  /* ── table ── */
  DEPT_F=holdRows; DEPT_P=1; renderDeptTable();
}





/* ═══════════════════════════════════════════════════════════════
   DEPT HOLD TAT CALCULATION
   Formula:
   - 1st hold only:  holdTAT = PSU_TIME - HOLD1_TIME
   - 2nd hold only:  holdTAT = PSU_TIME - HOLD2_TIME
   - Both holds:     holdTAT = PSU_TIME - HOLD2_TIME
     (compliance period is the real department wait;
      the gap between hold1→hold2 is employee work time)
═══════════════════════════════════════════════════════════════ */
function parseDT(val){
  if(!val||String(val).trim()===''||String(val).toLowerCase()==='nan')return null;
  var s=String(val).trim();
  var fmts=[
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/,
    /^(\d{1,2})-(\d{1,2})-(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/,
  ];
  // ISO
  var m=s.match(fmts[0]);
  if(m)return new Date(parseInt(m[1]),parseInt(m[2])-1,parseInt(m[3]),parseInt(m[4]),parseInt(m[5]),parseInt(m[6]||0));
  // DD/MM/YYYY HH:MM
  m=s.match(fmts[1]);
  if(m)return new Date(parseInt(m[3]),parseInt(m[2])-1,parseInt(m[1]),parseInt(m[4]),parseInt(m[5]),parseInt(m[6]||0));
  // DD-MM-YYYY HH:MM
  m=s.match(fmts[2]);
  if(m)return new Date(parseInt(m[3]),parseInt(m[1])-1,parseInt(m[2]),parseInt(m[4]),parseInt(m[5]),parseInt(m[6]||0));
  return null;
}

function diffMins(dt1,dt2){
  if(!dt1||!dt2)return null;
  var d=(dt2-dt1)/60000;
  return d>=0?Math.round(d):null;
}

function minsToHM(m){
  if(m===null||m===undefined)return '—';
  if(m<0)return '0m';
  var h=Math.floor(m/60),mn=m%60;
  return h>0?h+'h '+mn+'m':mn+'m';
}

function calcDeptHoldTAT(r){
  /* Returns {holdMins, empMins, scenario} */
  var h1t = D.hold1t_col  ? parseDT(r[D.hold1t_col])  : null;
  var h2t = D.hold2t_col  ? parseDT(r[D.hold2t_col])  : null;
  var psu = D.psu_time_col? parseDT(r[D.psu_time_col]): null;
  var asgn= D.date_col    ? parseDT(r[D.date_col])    : null;

  if(!psu) return {holdMins:null, empMins:null, scenario:'INCOMPLETE'};

  if(h1t && h2t){
    // Both holds: dept hold = PSU - 2nd hold time (compliance wait)
    // Employee worked: assign→hold1 + hold1→hold2 (already counted in emp_tat)
    var holdMins = diffMins(h2t, psu);
    var empMins  = asgn ? diffMins(asgn, h2t) : null; // approx total employee time
    return {holdMins:holdMins, empMins:empMins, scenario:'TWO_HOLDS'};
  }
  if(h1t){
    var holdMins = diffMins(h1t, psu);
    var empMins  = asgn ? diffMins(asgn, h1t) : null;
    return {holdMins:holdMins, empMins:empMins, scenario:'ONE_HOLD_1ST'};
  }
  if(h2t){
    var holdMins = diffMins(h2t, psu);
    var empMins  = asgn ? diffMins(asgn, h2t) : null;
    return {holdMins:holdMins, empMins:empMins, scenario:'ONE_HOLD_2ND'};
  }
  // No hold times recorded but case is HOLD status
  var empMins = asgn ? diffMins(asgn, psu) : null;
  return {holdMins:null, empMins:empMins, scenario:'NO_HOLD_TIME'};
}

function tatBucket(m){
  if(m===null)return null;
  if(m<=15) return '0–15 min';
  if(m<=30) return '16–30 min';
  if(m<=60) return '31–60 min';
  if(m<=120)return '61–120 min';
  return '>120 min';
}
var TAT_BKT_ORDER=['0–15 min','16–30 min','31–60 min','61–120 min','>120 min'];

function tatPillCls(m){
  if(m===null)return '';
  if(m<=30)return 'tat-ok';
  if(m<=60)return 'tat-warn';
  return 'tat-bad';
}

function deptSearch(){
  var q=document.getElementById('dept-search').value.toLowerCase();
  var rows=D.datasets.hold||[];
  DEPT_F=q?rows.filter(function(r){return D.columns.some(function(c){return(r[c]||'').toString().toLowerCase().indexOf(q)!==-1})}):rows;
  DEPT_P=1; renderDeptTable();
}
function renderDeptTable(){
  var EXTRA=['DEPT_HOLD_TAT','DEPT_EMP_TAT','DEPT_SCENARIO'];
  var cols=getSortedCols(D.columns);
  // inject TAT cols right after base cols if not present
  EXTRA.forEach(function(c){if(cols.indexOf(c)===-1)cols.push(c)});

  var total=DEPT_F.length,pages=Math.max(1,Math.ceil(total/PAGE_SZ));
  if(DEPT_P>pages)DEPT_P=pages;
  var paged=DEPT_F.slice((DEPT_P-1)*PAGE_SZ,DEPT_P*PAGE_SZ);

  var hh='<tr><th>#</th>';
  cols.forEach(function(c){hh+='<th title="'+ea(c)+'">'+esc(c)+'</th>'});
  hh+='</tr>';
  document.getElementById('dept-tbl-head').innerHTML=hh;

  var bh='';
  if(!paged.length){
    bh='<tr><td colspan="'+(cols.length+1)+'" class="empty-state">No hold records</td></tr>';
  } else {
    paged.forEach(function(r,i){
      bh+='<tr><td class="row-num">'+((DEPT_P-1)*PAGE_SZ+i+1)+'</td>';
      cols.forEach(function(c){
        // computed TAT cols
        if(c==='DEPT_HOLD_TAT'){
          var m=r._dept_hold_mins;
          bh+='<td><span class="tat-pill '+tatPillCls(m)+'">'+minsToHM(m)+'</span></td>';
          return;
        }
        if(c==='DEPT_EMP_TAT'){
          var m=r._dept_emp_mins;
          bh+='<td><span class="tat-pill '+tatPillCls(m)+'">'+minsToHM(m)+'</span></td>';
          return;
        }
        if(c==='DEPT_SCENARIO'){
          bh+='<td>'+mkScenarioBadge(r._dept_scenario||'')+'</td>';
          return;
        }
        var v=(r[c]||'').toString();
        if(D.ia_col&&c===D.ia_col)            bh+='<td>'+mkBadge(v)+'</td>';
        else if(c==='EMPLOYEE_TAT'||c==='HOLD_TAT') bh+='<td style="font-weight:700;font-family:var(--mono);color:var(--blue-d)">'+esc(v)+'</td>';
        else if(c==='TAT_SCENARIO')            bh+='<td>'+mkScenarioBadge(v)+'</td>';
        else                                   bh+='<td title="'+ea(v)+'">'+esc(v)+'</td>';
      });
      bh+='</tr>';
    });
  }
  document.getElementById('dept-tbl-body').innerHTML=bh;
  document.getElementById('dept-tbl-pg').innerHTML=pages>1?mkPg(DEPT_P,pages,'deptGoPage'):'';
}

function deptGoPage(p){DEPT_P=p;renderDeptTable()}
function exportDeptCSV(){
  var cols=getSortedCols(D.columns),lines=[cols.join(',')];
  DEPT_F.forEach(function(r){lines.push(cols.map(function(c){return'"'+(r[c]||'').toString().replace(/"/g,'""')+'"'}).join(','))});
  dlCsv('Hold_Cases.csv',lines.join('\n'));
}

/* ═══════════════════════════ TAT PAGE ════════════════════════════════════ */

/* ── cumulative state for each chart ── */
var _tp = {
  emp : { orig:[], labels:[], selIdx:-1, color:'rgba(22,163,74,.8)'  },
  hold: { orig:[], labels:[], selIdx:-1, color:'rgba(217,119,6,.8)' },
};
var _tp_cmpSelIdx = -1;
var _tp_cmpOrigE  = [];
var _tp_cmpOrigH  = [];
var _tp_cmpLabels = [];
var _tp_DIM       = 'rgba(180,180,180,0.2)';

/* ── generic cumulative update (single-dataset charts) ── */
function _tp_cumUpdate(chartKey, st, hintId){
  var ch = CHARTS[chartKey];
  if(!ch) return;
  var cum = [], sum = 0;
  for(var i = 0; i < st.orig.length; i++){
    if(i <= st.selIdx){ sum += st.orig[i]; cum.push(sum); }
    else { cum.push(null); }
  }
  ch.data.datasets[0].data            = cum;
  ch.data.datasets[0].backgroundColor = st.orig.map(function(_,i){
    return i <= st.selIdx ? st.color : _tp_DIM;
  });
  ch.update();
  var el = document.getElementById(hintId);
  if(el){
    var tot = st.orig.slice(0, st.selIdx+1).reduce(function(a,b){return a+b;},0);
    el.textContent = 'Cumulative Σ'+tot+' cases up to "'+st.labels[st.selIdx]+'" — click same bar or empty area to reset';
  }
}

/* ── generic reset ── */
function _tp_reset(chartKey, st, hintId){
  st.selIdx = -1;
  var ch = CHARTS[chartKey];
  if(!ch) return;
  ch.data.datasets[0].data            = st.orig.slice();
  ch.data.datasets[0].backgroundColor = st.color;
  ch.update();
  var el = document.getElementById(hintId);
  if(el) el.textContent = 'Click a bar to see cumulative total up to that bucket';
}

/* ── comparison chart cumulative (two datasets) ── */
function _tp_cmpUpdate(){
  var ch = CHARTS['tat-cmp'];
  if(!ch) return;
  var cumE=[], cumH=[], sumE=0, sumH=0;
  for(var i=0; i<_tp_cmpOrigE.length; i++){
    if(i <= _tp_cmpSelIdx){
      sumE += _tp_cmpOrigE[i]; cumE.push(sumE);
      sumH += _tp_cmpOrigH[i]; cumH.push(sumH);
    } else {
      cumE.push(null); cumH.push(null);
    }
  }
  ch.data.datasets[0].data = cumE;
  ch.data.datasets[1].data = cumH;
  ch.data.datasets[0].backgroundColor = _tp_cmpOrigE.map(function(_,i){ return i<=_tp_cmpSelIdx?'rgba(22,163,74,.75)':_tp_DIM; });
  ch.data.datasets[1].backgroundColor = _tp_cmpOrigH.map(function(_,i){ return i<=_tp_cmpSelIdx?'rgba(217,119,6,.75)':_tp_DIM;  });
  ch.update();
  var el = document.getElementById('tp-cmp-hint');
  if(el){
    var cE = _tp_cmpOrigE.slice(0,_tp_cmpSelIdx+1).reduce(function(a,b){return a+b;},0);
    var cH = _tp_cmpOrigH.slice(0,_tp_cmpSelIdx+1).reduce(function(a,b){return a+b;},0);
    el.textContent = 'Cumulative up to "'+_tp_cmpLabels[_tp_cmpSelIdx]+'": Emp Σ'+cE+' / Hold Σ'+cH+' — click same bar or empty area to reset';
  }
}

function _tp_cmpReset(){
  _tp_cmpSelIdx = -1;
  var ch = CHARTS['tat-cmp'];
  if(!ch) return;
  ch.data.datasets[0].data            = _tp_cmpOrigE.slice();
  ch.data.datasets[1].data            = _tp_cmpOrigH.slice();
  ch.data.datasets[0].backgroundColor = 'rgba(22,163,74,.75)';
  ch.data.datasets[1].backgroundColor = 'rgba(217,119,6,.75)';
  ch.update();
  var el = document.getElementById('tp-cmp-hint');
  if(el) el.textContent = 'Click a bar to see cumulative totals for both TAT types';
}

/* ── hint div helper ── */
function _tp_hint(id, canvasId, defaultText){
  /* inject after canvas if not already there */
  if(!document.getElementById(id)){
    var el  = document.createElement('div');
    el.id   = id;
    el.style.cssText = 'font-size:11px;color:#9AA0B8;text-align:center;margin-top:5px';
    var cvs = document.getElementById(canvasId);
    if(cvs) cvs.parentNode.insertBefore(el, cvs.nextSibling);
  }
  document.getElementById(id).textContent = defaultText || 'Click a bar to see cumulative total up to that bucket';
}

/* ── datalabels config factory ── */
function _tp_dlCfg(getSelIdx){
  return {
    anchor   : 'end',
    align    : 'end',
    offset   : -2,
    font     : { weight:'700', size:11 },
    color    : '#5A6280',
    formatter: function(value){
      if(value === null || value === 0) return '';
      return getSelIdx() !== -1 ? 'Σ'+value : String(value);
    }
  };
}

function buildTatPage(){
  var a = D.analytics;

  function fmtMin(m){
    if(m===null||m===undefined) return '—';
    return m<60?m+'m':Math.floor(m/60)+'h '+Math.round(m%60)+'m';
  }
  var empCount=0;
  for(var k in a.emp_tat_summary){ if(a.emp_tat_summary.hasOwnProperty(k)) empCount++; }
  /* ── Still Hold Cases (exclude CLOSED/DUPLICATE/CANCEL) ── */
var incCount = (D.datasets.total || []).filter(function(r){

  var finalStatus =
    (r['INITIAL ASSESSMENT (HIT / CLEARED)'] || '')
      .toString()
      .trim()
      .toUpperCase();

  /* exclude these */
  if(
    finalStatus === 'DUPLICATE' ||
    finalStatus === 'CLOSED' ||
    finalStatus === 'CANCEL'
  ){
    return false;
  }
  
  /* still hold logic */
  var psuRemark =
    (r['PSU REMARKS'] || '')
      .toString()
      .trim();

  return !psuRemark;

}).length;
// After computing incCount, override the backend value so both match
if(a.scenario_dist && a.scenario_dist.hasOwnProperty('INCOMPLETE')){
  a.scenario_dist['INCOMPLETE'] = incCount;
}

// ── Override scenario_dist with JS-computed counts ──

// NO_HOLD → Direct cleared (PSU = CL ISSUED DIRECTLY, not cancelled/duplicate/closed)
var noHoldCount = (D.datasets.total || []).filter(function(r){
  var finalStatus = (r['INITIAL ASSESSMENT (HIT / CLEARED)'] || '').toString().trim().toUpperCase();
  if(finalStatus === 'DUPLICATE' || finalStatus === 'CLOSED' || finalStatus === 'CANCEL') return false;
  var psu = (r[D.psu_col] || '').toString().trim().toUpperCase();
  return psu === 'CL ISSUED DIRECTLY';
}).length;

// ONE_HOLD_1ST → Cleared via TPC (PSU = CL ISSUED AFTER TPC, not cancelled/duplicate/closed)
var tpcCount = (D.datasets.total || []).filter(function(r){
  var finalStatus = (r['INITIAL ASSESSMENT (HIT / CLEARED)'] || '').toString().trim().toUpperCase();
  if(finalStatus === 'DUPLICATE' || finalStatus === 'CLOSED' || finalStatus === 'CANCEL') return false;
  var psu = (r[D.psu_col] || '').toString().trim().toUpperCase();
  return psu === 'CL ISSUED AFTER TPC';
}).length;

// Apply overrides
if(a.scenario_dist){
  a.scenario_dist['INCOMPLETE']  = incCount;
  a.scenario_dist['NO_HOLD']     = noHoldCount;
  a.scenario_dist['ONE_HOLD_1ST']= tpcCount;
}

// NOW compute scTotal (after all overrides are applied)
var sd = a.scenario_dist;
var scTotal = 0;
for(var sk in sd){ if(sd.hasOwnProperty(sk)) scTotal += sd[sk]; }
if(!scTotal) scTotal = 1;


  console.log('Still Hold Final Count =', incCount);
  var boxes=[
    {icon:'<span id="nicon"><i class="fa-solid fa-user"></i></span>',              lbl:'Avg Employee TAT',  val:fmtMin(a.avg_emp_tat),  sub:'Time PSU employee worked on case'},
    {icon:'<span id="nicon"><i class="fa-solid fa-building"></i></span>',          lbl:'Avg Hold/Dept TAT', val:fmtMin(a.avg_hold_tat), sub:'Time case waited at dept/compliance'},
    {icon:'<span id="nicon"><i class="fa-solid fa-users"></i></span>',             lbl:'Active Employees',  val:empCount,               sub:'With calculated TAT data'},
    {icon:'<span id="nicon"><i class="fa-solid fa-triangle-exclamation"></i></span>',lbl:'Still Hold Cases',val:incCount,               sub:'No PSU Remark time recorded'},
  ];
  var bHtml='';
  boxes.forEach(function(b){
    bHtml+='<div class="tat-box">'
      +'<div class="tat-box-icon">'+b.icon+'</div>'
      +'<div class="tat-box-label">'+b.lbl+'</div>'
      +'<div class="tat-box-val">'+b.val+'</div>'
      +'<div class="tat-box-sub">'+b.sub+'</div></div>';
  });
  document.getElementById('tat-summary-boxes').innerHTML=bHtml;

  /* ── scenario bars (unchanged) ── */
  var scMap={
    'NO_HOLD'      :{lbl:'No Hold (Direct)',     icon:'✅',c:'green'},
    'ONE_HOLD_1ST' :{lbl:'1st Hold (CL Issued After TPC Response)',icon:'⏸️',c:''},
    'ONE_HOLD_2ND' :{lbl:'2nd Hold (CL Issued After Compliance Response)',icon:'🏦',c:'blue'},
    'TWO_HOLDS'    :{lbl:'Both Holds',           icon:'🔄',c:''},
    'INCOMPLETE'   :{lbl:'Still Hold',           icon:'⚠️',c:''},
    'NO_ASSIGN_DATE':{lbl:'No Assign Date',      icon:'❓',c:''},
  };
  var sd=a.scenario_dist, scTotal=0;
  for(var sk in sd){ if(sd.hasOwnProperty(sk)) scTotal+=sd[sk]; }
  if(!scTotal) scTotal=1;
  var scHtml='';
  for(var sc in sd){
    if(!sd.hasOwnProperty(sc)) continue;
    var meta=scMap[sc]||{lbl:sc,icon:'📋',c:''};
    var pct=(sd[sc]/scTotal*100).toFixed(1);
    scHtml+='<div class="dbar-row">'
      +'<span class="dbar-lbl">'+meta.icon+' '+meta.lbl+'</span>'
      +'<div class="dbar-track"><div class="dbar-fill '+meta.c+'" style="width:'+pct+'%"><span class="dbar-cnt">'+sd[sc]+'</span></div></div>'
      +'<span class="dbar-pct">'+pct+'%</span></div>';
  }
  document.getElementById('scenario-bars').innerHTML=scHtml||'<div class="empty-state">No scenario data</div>';

  /* ── prepare data ── */
  var empLabels=[], empVals=[], holdLabels=[], holdVals=[];
  for(var bk in a.emp_tat_buckets){
    if(a.emp_tat_buckets.hasOwnProperty(bk)){
      empLabels.push(bk);
      empVals.push(a.emp_tat_buckets[bk]);
    }
  }
  for(var bk2 in a.hold_tat_buckets){
    if(a.hold_tat_buckets.hasOwnProperty(bk2)){
      holdLabels.push(bk2);
      holdVals.push(a.hold_tat_buckets[bk2]);
    }
  }

  /* comparison uses emp bucket order, merges hold */
  var cmpLabels=[], cmpEmp=[], cmpHold=[];
  for(var bk3 in a.emp_tat_buckets){
    if(a.emp_tat_buckets.hasOwnProperty(bk3)){
      cmpLabels.push(bk3);
      cmpEmp.push(a.emp_tat_buckets[bk3]);
      cmpHold.push(a.hold_tat_buckets[bk3]||0);
    }
  }

  /* save originals */
  _tp.emp.orig    = empVals.slice();
  _tp.emp.labels  = empLabels.slice();
  _tp.emp.selIdx  = -1;
  _tp.hold.orig   = holdVals.slice();
  _tp.hold.labels = holdLabels.slice();
  _tp.hold.selIdx = -1;
  _tp_cmpOrigE    = cmpEmp.slice();
  _tp_cmpOrigH    = cmpHold.slice();
  _tp_cmpLabels   = cmpLabels.slice();
  _tp_cmpSelIdx   = -1;

  /* ── CHART 1: Employee TAT ── */
  dch('chart-emp-tat');
  _tp_hint('tp-emp-hint','chart-emp-tat');
  CHARTS['chart-emp-tat'] = new Chart(document.getElementById('chart-emp-tat'),{
    type:'bar',
    data:{
      labels  : empLabels,
      datasets:[{ label:'Employee TAT', data:empVals.slice(),
                  backgroundColor:'rgba(22,163,74,.8)', borderRadius:5, borderSkipped:false }]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      layout:{ padding:{ top:22 } },
      onClick:function(evt,elements){
        if(!elements.length){ _tp_reset('chart-emp-tat',_tp.emp,'tp-emp-hint'); return; }
        var idx=elements[0].index;
        if(_tp.emp.selIdx===idx){ _tp_reset('chart-emp-tat',_tp.emp,'tp-emp-hint'); }
        else { _tp.emp.selIdx=idx; _tp_cumUpdate('chart-emp-tat',_tp.emp,'tp-emp-hint'); }
      },
      plugins:{
        legend:{ display:false },
        datalabels: _tp_dlCfg(function(){ return _tp.emp.selIdx; }),
        tooltip:{ callbacks:{ label:function(ctx){
          var tot=_tp.emp.orig.reduce(function(a,b){return a+b;},0)||1;
          return ' '+_tp.emp.orig[ctx.dataIndex]+' cases ('+(_tp.emp.orig[ctx.dataIndex]/tot*100).toFixed(1)+'%)';
        }}}
      },
      scales:{
        x:{ grid:{display:false}, ticks:{font:{size:10},color:'#9AA0B8'} },
        y:{ grid:{color:'#E2E5EE'}, ticks:{font:{size:11},color:'#9AA0B8'}, grace:'15%' }
      }
    }
  });

  /* ── CHART 2: Hold TAT ── */
  dch('chart-hold-tat');
  _tp_hint('tp-hold-hint','chart-hold-tat');
  CHARTS['chart-hold-tat'] = new Chart(document.getElementById('chart-hold-tat'),{
    type:'bar',
    data:{
      labels  : holdLabels,
      datasets:[{ label:'Hold TAT', data:holdVals.slice(),
                  backgroundColor:'rgba(217,119,6,.8)', borderRadius:5, borderSkipped:false }]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      layout:{ padding:{ top:22 } },
      onClick:function(evt,elements){
        if(!elements.length){ _tp_reset('chart-hold-tat',_tp.hold,'tp-hold-hint'); return; }
        var idx=elements[0].index;
        if(_tp.hold.selIdx===idx){ _tp_reset('chart-hold-tat',_tp.hold,'tp-hold-hint'); }
        else { _tp.hold.selIdx=idx; _tp_cumUpdate('chart-hold-tat',_tp.hold,'tp-hold-hint'); }
      },
      plugins:{
        legend:{ display:false },
        datalabels: _tp_dlCfg(function(){ return _tp.hold.selIdx; }),
        tooltip:{ callbacks:{ label:function(ctx){
          var tot=_tp.hold.orig.reduce(function(a,b){return a+b;},0)||1;
          return ' '+_tp.hold.orig[ctx.dataIndex]+' cases ('+(_tp.hold.orig[ctx.dataIndex]/tot*100).toFixed(1)+'%)';
        }}}
      },
      scales:{
        x:{ grid:{display:false}, ticks:{font:{size:10},color:'#9AA0B8'} },
        y:{ grid:{color:'#E2E5EE'}, ticks:{font:{size:11},color:'#9AA0B8'}, grace:'15%' }
      }
    }
  });

  /* ── CHART 3: Comparison ── */
  dch('tat-cmp');
  _tp_hint('tp-cmp-hint','chart-tat-cmp','Click a bar to see cumulative totals for both TAT types');
  CHARTS['tat-cmp'] = new Chart(document.getElementById('chart-tat-cmp'),{
    type:'bar',
    data:{
      labels  : cmpLabels,
      datasets:[
        { label:'Employee TAT', data:cmpEmp.slice(),  backgroundColor:'rgba(22,163,74,.75)',  borderRadius:4 },
        { label:'Hold TAT',     data:cmpHold.slice(), backgroundColor:'rgba(217,119,6,.75)',  borderRadius:4 },
      ]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      layout:{ padding:{ top:22 } },
      onClick:function(evt,elements){
        if(!elements.length){ _tp_cmpReset(); return; }
        var idx=elements[0].index;
        if(_tp_cmpSelIdx===idx){ _tp_cmpReset(); }
        else { _tp_cmpSelIdx=idx; _tp_cmpUpdate(); }
      },
      plugins:{
        legend:{ position:'bottom', labels:{font:{size:11},padding:10,color:'#5A6280'} },
        datalabels:{
          anchor:'end', align:'end', offset:-2,
          font:{ weight:'700', size:10 }, color:'#5A6280',
          formatter:function(value){
            if(value===null||value===0) return '';
            return _tp_cmpSelIdx !== -1 ? 'Σ'+value : String(value);
          }
        },
        tooltip:{ callbacks:{ label:function(ctx){
          var orig = ctx.datasetIndex===0 ? _tp_cmpOrigE : _tp_cmpOrigH;
          var tot  = orig.reduce(function(a,b){return a+b;},0)||1;
          return ' '+orig[ctx.dataIndex]+' ('+( orig[ctx.dataIndex]/tot*100).toFixed(1)+'%)';
        }}}
      },
      scales:{
        x:{ grid:{display:false}, ticks:{font:{size:10},color:'#9AA0B8'} },
        y:{ grid:{color:'#E2E5EE'}, ticks:{font:{size:11},color:'#9AA0B8'}, grace:'15%' }
      }
    }
  });

  renderEmpTable();
}

/* Per-employee summary table */
function renderEmpTable(){
  var summary=D.analytics.emp_tat_summary;
  var q=(document.getElementById('emp-search').value||'').toLowerCase();
  var rows=[];
  for(var name in summary){
    if(!summary.hasOwnProperty(name)) continue;
    if(q&&name.toLowerCase().indexOf(q)===-1) continue;
    rows.push({name:name, count:summary[name].total_cases, avg:summary[name].avg,
               min:summary[name].min, max:summary[name].max, cases:summary[name].cases});
  }
  rows.sort(function(a,b){return a.avg-b.avg});
  var html='';
  rows.forEach(function(r,i){
    var cls=r.avg<=30?'tat-ok':r.avg<=60?'tat-warn':'tat-bad';
    var lbl=r.avg<=30?'Good':r.avg<=60?'Moderate':'Slow';
    // calc avg hold
    var holdSum=0,holdCnt=0;
    r.cases.forEach(function(c){if(c.hold_tat!==null&&c.hold_tat>0){holdSum+=c.hold_tat;holdCnt++;}});
    var avgHold=holdCnt>0?(holdSum/holdCnt).toFixed(1):'—';
    html+='<tr style="cursor:pointer" onclick="showEmpDrill(\''+ea(r.name)+'\')" title="Click to see case breakdown">'
      +'<td class="row-num">'+(i+1)+'</td>'
      +'<td style="font-weight:600">'+esc(r.name)+'</td>'
      +'<td style="font-family:var(--font)">'+r.count+'</td>'
      +'<td><span class="tat-pill '+cls+'">'+r.avg+' min</span></td>'
      +'<td style="color:var(--green-d);font-family:var(--font)">'+r.min+'</td>'
      +'<td style="color:var(--red);font-family:var(--font)">'+r.max+'</td>'
      +'<td style="font-family:var(--font);color:var(--amber-d)">'+avgHold+(holdCnt>0?' min':'')+'</td>'
      +'<td><span class="tat-pill '+cls+'">'+lbl+'</span></td>'
      +'</tr>';
  });
  document.getElementById('emp-tbl-body').innerHTML=html||
    '<tr><td colspan="8" class="empty-state">No employee TAT data — ensure date/hold/PSU time columns are present</td></tr>';
}

/* Case drill-down for one employee */
function showEmpDrill(name){
  var summary=D.analytics.emp_tat_summary;
  var data=summary[name]; if(!data) return;
  document.getElementById('drill-title').textContent='📋 '+name+' — '+data.cases.length+' cases  |  Avg Emp TAT: '+data.avg+' min';
  var html='';
  console.log(data)
  data.cases.forEach(function(c,i){
    var eCls=c.emp_tat<=30?'tat-ok':c.emp_tat<=60?'tat-warn':'tat-bad';
    var hCls=!c.hold_tat||c.hold_tat===0?'tat-ok':c.hold_tat<=60?'tat-warn':'tat-bad';
    console.log(c)
    html+='<tr>'
      +'<td class="row-num">'+(i+1)+'</td>'
      +'<td style="font-family:var(--font);font-weight:600">'+esc(c.case_id||'—')+'</td>'
      +'<td style="font-size:11px;color:var(--text2)">'+esc(c.assign_time||'—')+'</td>'
      +'<td><span class="tat-pill '+eCls+'">'+esc(c.emp_tat_str||'—')+'</span></td>'
      +'<td><span class="tat-pill '+hCls+'">'+esc(c.hold_tat_str||'0m')+'</span></td>'
      +'<td>'+mkBadge(c.status||'')+'</td>'
      +'<td>'+mkScenarioBadge(c.scenario||'')+'</td>'
      +'<td style="font-size:12px;color:var(--text2)">'+esc(c.tpc||'—')+'</td>'
      +'<td style="font-size:11px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+ea(c.psu_remark||'')+'">'+esc(c.psu_remark||'—')+'</td>'
      +'<td style="font-size:11px;color:var(--text2)">'+esc(c.psu_time||'—')+'</td>'
      +'</tr>';
  });
  document.getElementById('drill-body').innerHTML=html||'<tr><td colspan="9" class="empty-state">No case detail</td></tr>';
  var drill=document.getElementById('emp-case-drill');
  drill.style.display='block';
  setTimeout(function(){drill.scrollIntoView({behavior:'smooth',block:'start'})},60);
}
function closeDrill(){document.getElementById('emp-case-drill').style.display='none'}

/* ═══════════════════════════ WORKFLOW PAGE ════════════════════════════════ */
var _wf_originalVals    = [];
var _wf_originalHours   = [];
var _wf_selectedIdx     = -1;
var _wf_hourEmployeeMap = {};   /* { "09:00": { "ALI": 3, "SARA": 1 }, ... } */

function _wf_buildHourEmpMap(){
  _wf_hourEmployeeMap = {};
  var summary = D.analytics.emp_tat_summary || {};

  for(var emp in summary){
    if(!summary.hasOwnProperty(emp)) continue;
    var cases = summary[emp].cases || [];

    for(var i = 0; i < cases.length; i++){
      var at = cases[i].assign_time;   /* "20/05/2026 11:06" */
      if(!at) continue;

      /* parse hour from "DD/MM/YYYY HH:MM" or "YYYY-MM-DD HH:MM" */
      var timePart = at.indexOf(' ') !== -1 ? at.split(' ')[1] : '';
      if(!timePart) continue;
      var hr = parseInt(timePart.split(':')[0]);
      if(isNaN(hr)) continue;

      /* format to match hour_dist key — try both "9:00" and "09:00" */
      var hKey  = hr + ':00';
      var hKey2 = (hr < 10 ? '0' : '') + hr + ':00';

      /* we'll store under both and resolve later */
      [hKey, hKey2].forEach(function(k){
        if(!_wf_hourEmployeeMap[k]) _wf_hourEmployeeMap[k] = {};
        _wf_hourEmployeeMap[k][emp] = (_wf_hourEmployeeMap[k][emp] || 0) + 1;
      });
    }
  }
}

function _wf_showResourcePanel(hourLabel, totalCases){
  var panel = document.getElementById('wf-resource-panel');
  var title = document.getElementById('wf-resource-title');
  var grid  = document.getElementById('wf-resource-grid');
  if(!panel) return;

  var empData = _wf_hourEmployeeMap[hourLabel] || {};
  var entries = [];
  for(var emp in empData){
    if(empData.hasOwnProperty(emp)) entries.push({ name: emp, count: empData[emp] });
  }
  entries.sort(function(a,b){ return b.count - a.count; });

  if(entries.length === 0){
    panel.style.display = 'none';
    return;
  }

  title.textContent = 'Resources active at ' + hourLabel
                    + ' — ' + entries.length + ' officer'
                    + (entries.length !== 1 ? 's' : '')
                    + ', ' + totalCases + ' case' + (totalCases !== 1 ? 's' : '');

  var maxCount = entries[0].count || 1;
  var colors   = ['#C8102E','#D97706','#1E5FA8','#16A34A','#7C3AED','#0D9488','#DB2777','#EA580C'];

  var html = '';
  entries.forEach(function(e, i){
    var pct  = Math.round(e.count / totalCases * 100);
    var barW = Math.round(e.count / maxCount * 100);
    var col  = colors[i % colors.length];
    html += '<div class="wf-res-card">'
          +   '<div class="wf-res-top">'
          +     '<span class="wf-res-name">'+esc(e.name)+'</span>'
          +     '<span class="wf-res-count" style="color:'+col+'">'+e.count+' case'+(e.count!==1?'s':'')+'</span>'
          +   '</div>'
          +   '<div class="wf-res-bar-bg">'
          +     '<div class="wf-res-bar-fill" style="width:'+barW+'%;background:'+col+'"></div>'
          +   '</div>'
          // +   '<div class="wf-res-pct">'+pct+'% of hour</div>'
          + '</div>';
  });
  grid.innerHTML  = html;
  panel.style.display = 'block';
}

function _wf_hideResourcePanel(){
  var panel = document.getElementById('wf-resource-panel');
  if(panel) panel.style.display = 'none';
}

function _wf_barColors(hours){
  return hours.map(function(h){
    var hr = parseInt(h);
    if(hr >= 9  && hr < 17) return 'rgba(200,16,46,0.8)';
    if(hr >= 17 && hr < 21) return 'rgba(217,119,6,0.75)';
    return 'rgba(30,95,168,0.6)';
  });
}

function _wf_updateCumulative(){
  var cumVals = [];
  var sum     = 0;
  for(var i = 0; i < _wf_originalVals.length; i++){
    if(i <= _wf_selectedIdx){
      sum += _wf_originalVals[i];
      cumVals.push(sum);
    } else {
      cumVals.push(null);
    }
  }
  var ch  = CHARTS['hourly'];
  var bcs = _wf_barColors(_wf_originalHours).map(function(c, i){
    return i <= _wf_selectedIdx ? c : 'rgba(180,180,180,0.2)';
  });
  ch.data.datasets[0].data            = cumVals;
  ch.data.datasets[0].label           = 'Cumulative cases (up to ' + _wf_originalHours[_wf_selectedIdx] + ')';
  ch.data.datasets[0].backgroundColor = bcs;
  ch.update();
}

function _wf_reset(){
  _wf_selectedIdx = -1;
  var ch = CHARTS['hourly'];
  ch.data.datasets[0].data            = _wf_originalVals.slice();
  ch.data.datasets[0].label           = 'Cases';
  ch.data.datasets[0].backgroundColor = _wf_barColors(_wf_originalHours);
  ch.update();
  _wf_hideResourcePanel();
  var hint = document.getElementById('wf-chart-hint');
  if(hint) hint.textContent = 'Click a bar to see cumulative total and resource breakdown for that hour';
}

/* ─────────────────────────────────────────────────────────────
   MAIN ENTRY
   ───────────────────────────────────────────────────────────── */
function buildWorkflow(){

  /* ── data prep ── */
  var hd    = D.analytics.hour_dist;
  var hours = [], vals = [], hkeys = [];
  for(var k in hd){ if(hd.hasOwnProperty(k)) hkeys.push(k); }
  hkeys.sort();
  hkeys.forEach(function(k){ hours.push(k); vals.push(hd[k]); });
  var total  = vals.reduce(function(a,b){ return a+b; }, 0) || 1;
  var sorted = hours.map(function(h,i){ return{h:h,v:vals[i]}; })
                    .sort(function(a,b){ return b.v - a.v; });

  /* ── save originals ── */
  _wf_originalVals  = vals.slice();
  _wf_originalHours = hours.slice();
  _wf_selectedIdx   = -1;

  /* ── build hour→employee map from emp_tat_summary ── */
  _wf_buildHourEmpMap();

  /* ── peak cards ── */
  var icons   = [
    '<span id="nicon"><i class="fa-solid fa-fire"></i></span>',
    '<span id="nicon"><i class="fa-solid fa-bolt"></i></span>',
    '<span id="nicon"><i class="fa-solid fa-chart-line"></i></span>',
    '<span id="nicon"><i class="fa-solid fa-chart-column"></i></span>'
  ];
  var pLabels = ['Peak Hour','2nd Peak','3rd Peak','Active Hour'];
  var ph = '';
  for(var p = 0; p < Math.min(sorted.length, 4); p++){
    ph += '<div class="wf-peak"><div style="font-size:22px">'+icons[p]+'</div>'
        + '<div class="wf-time">'+sorted[p].h+'</div>'
        + '<div class="wf-cnt">'+sorted[p].v+' cases</div>'
        + '<div class="wf-lbl">'+pLabels[p]+'</div></div>';
  }
  document.getElementById('wf-peaks').innerHTML = ph || '<div class="empty-state">No time data</div>';

  /* ── inject resource panel HTML if it doesn't exist yet ── */
  if(!document.getElementById('wf-resource-panel')){
    var rpDiv = document.createElement('div');
    rpDiv.innerHTML =
      '<div id="wf-resource-panel" style="display:none;margin-top:14px">'
    +   '<div id="wf-resource-title" style="font-size:12px;font-weight:700;color:var(--text-muted,#6B7280);'
    +       'text-transform:uppercase;letter-spacing:.07em;margin-bottom:10px"></div>'
    +   '<div id="wf-resource-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px"></div>'
    + '</div>';
    /* insert after the chart-hourly canvas wrapper */
    var chartWrap = document.getElementById('chart-hourly').parentNode;
    chartWrap.parentNode.insertBefore(rpDiv.firstChild, chartWrap.nextSibling);
  }

  /* ── inject scoped styles once ── */
  if(!document.getElementById('wf-res-styles')){
    var s = document.createElement('style');
    s.id  = 'wf-res-styles';
    s.textContent =
      '.wf-res-card{background:var(--card,#fff);border:1px solid var(--border-col,#e5e7eb);'
    +   'border-radius:8px;padding:10px 12px}'
    + '.wf-res-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}'
    + '.wf-res-name{font-size:13px;font-weight:700;color:var(--text-primary,#111)}'
    + '.wf-res-count{font-size:12px;font-weight:700}'
    + '.wf-res-bar-bg{height:6px;background:var(--bg2,#f3f4f6);border-radius:3px;overflow:hidden;margin-bottom:4px}'
    + '.wf-res-bar-fill{height:100%;border-radius:3px;transition:width .4s}'
    + '.wf-res-pct{font-size:10px;color:var(--text-muted,#6B7280)}';
    document.head.appendChild(s);
  }

  /* ── hint text ── */
  if(!document.getElementById('wf-chart-hint')){
    var hintDiv = document.createElement('div');
    hintDiv.id = 'wf-chart-hint';
    hintDiv.style.cssText = 'font-size:11px;color:#9CA3AF;text-align:center;margin-top:6px';
    var chartWrap2 = document.getElementById('chart-hourly').parentNode;
    chartWrap2.parentNode.insertBefore(hintDiv, chartWrap2.nextSibling);
  }
  document.getElementById('wf-chart-hint').textContent =
    'Click a bar to see cumulative total and resource breakdown for that hour';

  /* ── hourly bar chart ── */
  dch('hourly');

  CHARTS['hourly'] = new Chart(document.getElementById('chart-hourly'), {
    type: 'bar',
    data: {
      labels  : hours,
      datasets: [{
        label          : 'Cases',
        data           : vals.slice(),
        backgroundColor: _wf_barColors(hours),
        borderRadius   : 4,
        borderSkipped  : false
      }]
    },
    options: {
      responsive          : true,
      maintainAspectRatio : false,

      layout: { padding: { top: 20 } },   /* room for datalabels */

      plugins: {
        legend: { display: false },

        /* ── value label on every bar ── */
        datalabels: {
          anchor   : 'end',
          align    : 'end',
          offset   : -2,
          font     : { weight: '700', size: 11 },
          color    : function(ctx){
            var hr = parseInt(hours[ctx.dataIndex]);
            if(hr >= 9  && hr < 17) return '#C8102E';
            if(hr >= 17 && hr < 21) return '#D97706';
            return '#1E5FA8';
          },
          formatter: function(value){
            if(value === null || value === 0) return '';
            return _wf_selectedIdx !== -1 ? 'Σ' + value : String(value);
          }
        }
      },

      onClick: function(evt, elements){
        if(!elements.length){
          _wf_reset();
          return;
        }
        var idx = elements[0].index;

        if(_wf_selectedIdx === idx){
          /* same bar → reset */
          _wf_reset();
        } else {
          /* new bar → cumulative + resource panel */
          _wf_selectedIdx = idx;
          _wf_updateCumulative();

          var hourLabel  = _wf_originalHours[idx];
          var totalCount = _wf_originalVals[idx];
          _wf_showResourcePanel(hourLabel, totalCount);

          var hint = document.getElementById('wf-chart-hint');
          if(hint) hint.textContent =
            hourLabel + ': ' + totalCount + ' case' + (totalCount!==1?'s':'')
            + ' — cumulative Σ' + _wf_originalVals.slice(0, idx+1).reduce(function(a,b){return a+b;},0)
            + ' | click same bar or empty area to reset';
        }
      },

      scales: {
        x: {
          grid : { display: false },
          ticks: { font: { size: 11 } }
        },
        y: {
          grid : { color: '#E2E5EE' },
          ticks: { font: { size: 11 } },
          grace: '15%'   /* headroom so labels don't clip */
        }
      }
    }
  });

  /* ── shift pie (unchanged) ── */
  var shifts = {
    'Morning (06-12)'  : 0,
    'Afternoon (12-17)': 0,
    'Evening (17-21)'  : 0,
    'Night (21-06)'    : 0
  };
  hours.forEach(function(h){
    var hr = parseInt(h);
    if     (hr >= 6  && hr < 12) shifts['Morning (06-12)']    += hd[h];
    else if(hr >= 12 && hr < 17) shifts['Afternoon (12-17)']  += hd[h];
    else if(hr >= 17 && hr < 21) shifts['Evening (17-21)']    += hd[h];
    else                         shifts['Night (21-06)']       += hd[h];
  });
  var sK = ['Morning (06-12)','Afternoon (12-17)','Evening (17-21)','Night (21-06)'];
  var sV = sK.map(function(k){ return shifts[k]; });

  dch('tod-pie');
  CHARTS['tod-pie'] = new Chart(document.getElementById('chart-tod-pie'),{
    type: 'pie',
    data: {
      labels  : sK,
      datasets: [{
        data           : sV,
        backgroundColor: ['rgba(200,16,46,.85)','rgba(217,119,6,.85)','rgba(124,58,237,.8)','rgba(30,95,168,.8)'],
        borderWidth    : 2,
        borderColor    : '#fff'
      }]
    },
    options: {
      responsive         : true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position:'bottom', labels:{ font:{size:11}, padding:10, color:'#5A6280' } }
      }
    }
  });

  var sc    = ['#C8102E','#D97706','#7C3AED','#1E5FA8'];
  var sHtml = '';
  sK.forEach(function(k,i){
    var pct = (sV[i]/total*100).toFixed(1);
    sHtml += '<div class="prog-row">'
           +   '<span class="prog-lbl" style="width:140px;font-size:11px">'+k+'</span>'
           +   '<div class="prog-track"><div class="prog-fill" style="width:'+pct+'%;background:'+sc[i]+'"></div></div>'
           +   '<span class="prog-val">'+sV[i]+'</span>'
           + '</div>';
  });
  document.getElementById('shift-summary').innerHTML =
    sHtml || '<div class="empty-state">No time data</div>';
}


/* ═══════════════════════════ TPC PAGE ════════════════════════════════════ */
function buildTpc(){
  var tpc  = D.analytics.tpc_dist      || {};
  var hd   = D.analytics.tpc_hold_dist || {};
  document.getElementById('tpc-col-chip').textContent =
    D.tpc_col ? 'Column: '+D.tpc_col : '⚠ TPC column not found';

  /* ── KPI strip: top 4 cities by hold count ── */
  var pairs = [];
  for(var k in hd){ if(hd.hasOwnProperty(k)) pairs.push({city:k, d:hd[k]}); }
  pairs.sort(function(a,b){ return b.d.any_hold - a.d.any_hold; });
  var topHoldHtml = '';
  pairs.slice(0,4).forEach(function(p){
    var holdPct = p.d.total ? (p.d.any_hold/p.d.total*100).toFixed(1) : '0';
    topHoldHtml +=
      '<div class="kpi" style="--kc:var(--amber);--kb:var(--amber-l);--kt:var(--amber-d);--kg:rgba(217,119,6,.15);cursor:default">'
      +'<div class="kpi-top"><div class="kpi-icon"><span id="nicon"><i class="fa-solid fa-city"></i></span></div>'
      +'<span class="kpi-delta" style="color:var(--amber-d)">'+holdPct+'% held</span></div>'
      +'<div class="kpi-label">'+esc(p.city)+'</div>'
      +'<div class="kpi-val">'+p.d.any_hold+'<span style="font-size:14px;color:var(--text2);font-family:var(--font)"> / '+p.d.total+'</span></div>'
      +'</div>';
  });
  document.getElementById('tpc-kpi-strip').innerHTML =
    topHoldHtml || '<div class="empty-state">No TPC hold data</div>';

  /* ── Doughnut: total cases per city ── */
  var labels=[], vals=[];
  for(var k in tpc){ if(tpc.hasOwnProperty(k)){ labels.push(k); vals.push(tpc[k]); }}
  if(!labels.length){
    document.getElementById('chart-tpc-donut').parentElement.innerHTML =
      '<div class="empty-state">No TPC data</div>';
  } else {
    dch('tpc-donut');
    CHARTS['tpc-donut'] = new Chart(document.getElementById('chart-tpc-donut'),{
      type:'doughnut',
      data:{labels:labels.slice(0,12), datasets:[{
        data:vals.slice(0,12), backgroundColor:COLORS,
        borderWidth:2, borderColor:'#fff', hoverOffset:8
      }]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'55%',
        plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:8,color:'#5A6280',boxWidth:12}}}}
    });
  }

  /* ── Horizontal bar: hold count per city (sorted by hold desc) ── */
  var holdPairs = [];
  for(var k in hd){ if(hd.hasOwnProperty(k)) holdPairs.push({l:k, v:hd[k].any_hold, t:hd[k].total}); }
  holdPairs.sort(function(a,b){ return b.v - a.v; });
  var hLabels = holdPairs.slice(0,15).map(function(p){ return p.l; });
  var hVals   = holdPairs.slice(0,15).map(function(p){ return p.v; });
  var hTot    = holdPairs.slice(0,15).map(function(p){ return p.t - p.v; }); // non-hold
  dch('tpc-hold-bar');
  CHARTS['tpc-hold-bar'] = new Chart(document.getElementById('chart-tpc-hold-bar'),{
    type:'bar',
    data:{labels:hLabels, datasets:[
      {label:'On Hold', data:hVals, backgroundColor:'rgba(217,119,6,0.85)', borderRadius:4, borderSkipped:false},
      {label:'Other',   data:hTot,  backgroundColor:'rgba(200,16,46,0.25)', borderRadius:4, borderSkipped:false},
    ]},
    options:{responsive:true,maintainAspectRatio:false,indexAxis:'y',
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:8,color:'#5A6280'}}},
      scales:{
        x:{stacked:true, grid:{color:'#E2E5EE'}, ticks:{font:{size:10},color:'#9AA0B8'}},
        y:{stacked:true, grid:{display:false},   ticks:{font:{size:10},color:'#5A6280'}}
      }}
  });

  /* ── Stacked bar: total / hold / cleared per city ── */
  var stPairs = [];
  for(var k in hd){ if(hd.hasOwnProperty(k)) stPairs.push({l:k, d:hd[k]}); }
  stPairs.sort(function(a,b){ return b.d.total - a.d.total; });
  stPairs = stPairs.slice(0,15);
  var stL  = stPairs.map(function(p){ return p.l; });
  var stCl = stPairs.map(function(p){ return p.d.cleared; });
  var stH1 = stPairs.map(function(p){ return p.d.hold1; });
  var stH2 = stPairs.map(function(p){ return p.d.hold2 - Math.min(p.d.hold2, p.d.hold1); }); // avoid double-count
  var stOt = stPairs.map(function(p){
    return Math.max(0, p.d.total - p.d.cleared - p.d.any_hold - p.d.hit - p.d.closed - p.d.duplicate);
  });
  dch('tpc-stacked');
  CHARTS['tpc-stacked'] = new Chart(document.getElementById('chart-tpc-stacked'),{
    type:'bar',
    data:{labels:stL, datasets:[
      {label:'Cleared',   data:stCl, backgroundColor:'rgba(22,163,74,.8)',  borderRadius:0},
      {label:'1st Hold',  data:stH1, backgroundColor:'rgba(217,119,6,.85)', borderRadius:0},
      {label:'2nd Hold',  data:stH2, backgroundColor:'rgba(200,16,46,.8)',  borderRadius:0},
      {label:'Other',     data:stOt, backgroundColor:'rgba(148,163,184,.6)',borderRadius:0},
    ]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:10,color:'#5A6280'}}},
      scales:{
        x:{stacked:true, grid:{display:false}, ticks:{font:{size:10},color:'#9AA0B8'}},
        y:{stacked:true, grid:{color:'#E2E5EE'},ticks:{font:{size:11},color:'#9AA0B8'}}
      }}
  });

  renderTpcTable();
}


/* ── Rankings table ── */
function renderTpcTable(){
  var tpc = D.analytics.tpc_dist      || {};
  var hd  = D.analytics.tpc_hold_dist || {};
  var q   = (document.getElementById('tpc-search').value || '').toLowerCase();
  var sortBy = (document.getElementById('tpc-sort') || {}).value || 'total';

  var pairs = [];
  for(var k in hd){
    if(!hd.hasOwnProperty(k)) continue;
    if(q && k.toLowerCase().indexOf(q) === -1) continue;
    pairs.push({ city:k, d:hd[k] });
  }

  pairs.sort(function(a,b){
    if(sortBy==='hold')     return b.d.any_hold - a.d.any_hold;
    if(sortBy==='hold_pct'){
      var pa=a.d.total?(a.d.any_hold/a.d.total):0;
      var pb=b.d.total?(b.d.any_hold/b.d.total):0;
      return pb-pa;
    }
    return b.d.total - a.d.total; // default: total
  });

  var maxTotal = pairs.reduce(function(m,p){ return Math.max(m,p.d.total); },1);
  var html = '';

  pairs.forEach(function(p, i){
    var rank = i+1;
    var rc   = rank===1?'rk1':rank===2?'rk2':rank===3?'rk3':'rko';
    var d    = p.d;
    var holdPct  = d.total ? (d.any_hold/d.total*100).toFixed(1) : '0.0';
    var clPct    = d.total ? (d.cleared /d.total*100).toFixed(1) : '0.0';
    var barTotal = (d.total/maxTotal*100).toFixed(1);
    var barHold  = d.total ? (d.any_hold/d.total*100).toFixed(1) : '0';
    var barCl    = d.total ? (d.cleared /d.total*100).toFixed(1) : '0';
    // colour hold% cell
    var hCellColor = parseFloat(holdPct)>=50?'var(--red)':parseFloat(holdPct)>=25?'var(--amber-d)':'var(--green-d)';

    html +=
      '<tr style="cursor:pointer" onclick="showTpcDrill(\''+ea(p.city)+'\')" title="Click to expand">'
      +'<td><div class="tpc-rank '+rc+'">'+rank+'</div></td>'
      +'<td style="font-weight:600">'+esc(p.city)+'</td>'
      // Total with mini bar
      +'<td><div style="font-family:var(--font);font-weight:700">'+d.total+'</div>'
      +'<div style="height:4px;background:var(--bg-deep);border-radius:99px;margin-top:3px">'
      +'<div style="height:4px;background:var(--red);border-radius:99px;width:'+barTotal+'%"></div></div></td>'
      // Cleared
      +'<td style="color:var(--green-d);font-family:var(--font);font-weight:600">'+d.cleared
      +'<span style="font-size:10px;color:var(--text3);font-family:var(--font)"> ('+clPct+'%)</span></td>'
      // Any hold
      +'<td style="color:var(--amber-d);font-family:var(--font);font-weight:700">'+d.any_hold+'</td>'
      // 1st hold
      +'<td style="font-family:var(--font)">'+d.hold1+'</td>'
      // 2nd hold
      +'<td style="font-family:var(--font)">'+d.hold2+'</td>'
      // Hold %
      +'<td><span style="font-weight:700;color:'+hCellColor+';font-family:var(--font)">'+holdPct+'%</span></td>'
      // Ratio bar: cleared vs hold vs other
      +'<td>'
      +'<div style="height:10px;border-radius:99px;overflow:hidden;background:var(--bg-deep);display:flex">'
      +'<div style="width:'+barCl+'%;background:rgba(22,163,74,.8)" title="Cleared '+clPct+'%"></div>'
      +'<div style="width:'+barHold+'%;background:rgba(217,119,6,.85)" title="Hold '+holdPct+'%"></div>'
      +'</div>'
      +'<div style="display:flex;gap:8px;margin-top:3px;font-size:10px">'
      +'<span style="color:var(--green-d)">■ '+clPct+'%</span>'
      +'<span style="color:var(--amber-d)">■ '+holdPct+'%</span>'
      +'</div></td>'
      +'</tr>';
  });

  document.getElementById('tpc-tbl-body').innerHTML =
    html || '<tr><td colspan="9" class="empty-state">No TPC data</td></tr>';
}

/* ── City drill panel ── */
function showTpcDrill(city){
  var hd = D.analytics.tpc_hold_dist || {};
  var d  = hd[city]; if(!d) return;
  document.getElementById('tpc-drill-title').textContent = '🏙️ '+city+' — Case Breakdown';
  var holdPct = d.total?(d.any_hold/d.total*100).toFixed(1):'0';
  var clPct   = d.total?(d.cleared /d.total*100).toFixed(1):'0';
var items = [
  {icon:'<span id="nicon"><i class="fa-solid fa-clipboard-list"></i></span>', lbl:'Total Cases',   val:d.total,     color:'var(--red)',     sub:'100%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-circle-check"></i></span>',  lbl:'Cleared',       val:d.cleared,   color:'var(--green-d)', sub:clPct+'%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-circle-pause"></i></span>',  lbl:'Any Hold',      val:d.any_hold,  color:'var(--amber-d)', sub:holdPct+'%'},
  {icon:'<span id="nicon"><i class="fa-regular fa-file-lines"></i></span>',  lbl:'1st Hold',      val:d.hold1,     color:'var(--amber-d)', sub:d.total?(d.hold1/d.total*100).toFixed(1)+'%':'0%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-building-columns"></i></span>', lbl:'2nd Hold',   val:d.hold2,     color:'var(--red)',     sub:d.total?(d.hold2/d.total*100).toFixed(1)+'%':'0%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-bullseye"></i></span>',      lbl:'HIT',           val:d.hit,       color:'var(--red)',     sub:d.total?(d.hit/d.total*100).toFixed(1)+'%':'0%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-lock"></i></span>',          lbl:'Closed',        val:d.closed,    color:'var(--blue-d)',  sub:d.total?(d.closed/d.total*100).toFixed(1)+'%':'0%'},
  {icon:'<span id="nicon"><i class="fa-solid fa-copy"></i></span>',          lbl:'Duplicate',     val:d.duplicate, color:'var(--purple-d)',sub:d.total?(d.duplicate/d.total*100).toFixed(1)+'%':'0%'},
];
  var cardHtml = '<div class="city-grid">';
  items.forEach(function(it){
    cardHtml +=
      '<div class="city-card"><div class="cc-icon">'+it.icon+'</div>'
      +'<div class="cc-label">'+it.lbl+'</div>'
      +'<div class="cc-val" style="color:'+it.color+'">'+it.val+'</div>'
      +'<div class="cc-sub">'+it.sub+'</div></div>';
  });
  cardHtml += '</div>';

  // mini stacked bar
  var clW  = d.total?(d.cleared /d.total*100).toFixed(1):0;
  var h1W  = d.total?(d.hold1   /d.total*100).toFixed(1):0;
  var h2W  = d.total?(d.hold2   /d.total*100).toFixed(1):0;
  var otW  = Math.max(0, 100 - parseFloat(clW) - parseFloat(h1W) - parseFloat(h2W));
  cardHtml +=
    '<div style="margin-top:1rem;background:var(--surface2);border-radius:var(--r-lg);padding:1rem">'
    +'<div style="font-size:12px;font-weight:700;margin-bottom:.5rem;color:var(--text2)">CASE STATUS DISTRIBUTION</div>'
    +'<div style="height:22px;border-radius:99px;overflow:hidden;display:flex;background:var(--bg-deep)">'
    +'<div style="width:'+clW+'%;background:rgba(22,163,74,.8);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff" title="Cleared">'+clW+'%</div>'
    +'<div style="width:'+h1W+'%;background:rgba(217,119,6,.85);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff" title="1st Hold">'+h1W+'%</div>'
    +'<div style="width:'+h2W+'%;background:rgba(200,16,46,.8);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff" title="2nd Hold">'+h2W+'%</div>'
    +'<div style="width:'+otW+'%;background:rgba(148,163,184,.5)" title="Other"></div>'
    +'</div>'
    +'<div style="display:flex;gap:16px;margin-top:.5rem;font-size:11px">'
    +'<span style="color:var(--green-d)">■ Cleared '+clW+'%</span>'
    +'<span style="color:var(--amber-d)">■ 1st Hold '+h1W+'%</span>'
    +'<span style="color:var(--red)">■ 2nd Hold '+h2W+'%</span>'
    +'<span style="color:var(--text3)">■ Other '+otW.toFixed(1)+'%</span>'
    +'</div></div>';

  document.getElementById('tpc-drill-body').innerHTML = cardHtml;
  var drill = document.getElementById('tpc-drill');
  drill.style.display = 'block';
  setTimeout(function(){ drill.scrollIntoView({behavior:'smooth',block:'start'}); }, 60);
}

function closeTpcDrill(){
  document.getElementById('tpc-drill').style.display='none';
}
/* ═══════════════════════════ HELPERS ═════════════════════════════════════ */
function getSortedCols(columns){
  // Include computed TAT columns + all original columns, in priority order
  var allCols = columns.slice();
  // Ensure computed cols are in the list
  ['EMPLOYEE_TAT','HOLD_TAT','TAT_SCENARIO'].forEach(function(c){
    if(allCols.indexOf(c)===-1) allCols.push(c);
  });
  var upper=allCols.map(function(c){return c.toUpperCase()});
  function fi(pu){
    for(var i=0;i<upper.length;i++){if(upper[i]===pu) return i}
    for(var i=0;i<upper.length;i++){if(upper[i].indexOf(pu)!==-1) return i}
    return -1;
  }
  var seen={},ordered=[];
  PCOLS.forEach(function(p){var idx=fi(p.toUpperCase());if(idx!==-1&&!seen[idx]){seen[idx]=true;ordered.push(idx)}});
  for(var j=0;j<allCols.length;j++){if(!seen[j]) ordered.push(j)}
  // Return up to 20 columns (raised limit so nothing important is cut off)
  return ordered.slice(0,20).map(function(i){return allCols[i]});
}

function mkBadge(val){
  var v=val.trim().toUpperCase();
  var cls={CLEARED:'b-cleared',HOLD:'b-hold',CLOSED:'b-closed',HIT:'b-hit',DUPLICATE:'b-dup'}[v];
  return cls?'<span class="badge '+cls+'">'+esc(val)+'</span>':esc(val);
}

function mkScenarioBadge(val){
  var map={
    'NO_HOLD':      {cls:'sc-no', lbl:'Direct'},
    'ONE_HOLD_1ST': {cls:'sc-1h', lbl:'1 Hold'},
    'ONE_HOLD_2ND': {cls:'sc-1h', lbl:'Compliance'},
    'TWO_HOLDS':    {cls:'sc-2h', lbl:'2 Holds'},
    'INCOMPLETE':   {cls:'sc-inc',lbl:'Open'},
    'NO_ASSIGN_DATE':{cls:'sc-inc',lbl:'No Date'},
  };
  var m=map[val];
  return m?'<span class="sc-badge '+m.cls+'">'+m.lbl+'</span>':esc(val||'—');
}

function mkPg(cur,total,fn){
  return '<button onclick="'+fn+'(1)" '+(cur===1?'disabled':'')+'">«</button>'
    +'<button onclick="'+fn+'('+(cur-1)+')" '+(cur===1?'disabled':'')+'">‹</button>'
    +'<span class="pg-info">Page '+cur+' of '+total+'</span>'
    +'<button onclick="'+fn+'('+(cur+1)+')" '+(cur===total?'disabled':'')+'">›</button>'
    +'<button onclick="'+fn+'('+total+')" '+(cur===total?'disabled':'')+'">»</button>';
}

function dlCsv(name,content){
  var blob=new Blob([content],{type:'text/csv'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download=name;a.click();
  URL.revokeObjectURL(url);
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function ea(s){return esc(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;')}



// /* ─────────────────────────────────────────────────────────────
//    HELPERS — mirrors your existing psu() / tatV() pattern
//    ───────────────────────────────────────────────────────────── */
// function fifi_psuVal(r){
//   return D.psu_col ? String(r[D.psu_col]||'').trim().toUpperCase() : '';
// }
// function fifi_tatVal(r){
//   if(!D.tat_col) return null;
//   var v = parseFloat(r[D.tat_col]||'');
//   return isNaN(v) ? null : v;
// }
// function fifi_dateMonth(r){
//   if(!D.date_col) return null;
//   var raw = r[D.date_col];
//   if(!raw) return null;
//   var d = new Date(raw);
//   if(isNaN(d)) return null;
//   return d.getMonth(); /* 0-11 */
// }

// /* classify each FIFI row into one of 4 types */
// function fifi_type(pv){
//   if(pv.indexOf('RESOLVED BY FIFI')  !== -1) return 0; /* Resolved  */
//   if(pv.indexOf('ARRANGED BY FIFI')  !== -1) return 1; /* Arranged  */
//   return -1; /* shouldn't happen — row only in FD.fifi if one matched */
// }

// var FIFI_TYPES  = ['Resolved by FIFI','Arranged by FIFI'];
// var FIFI_COLORS = ['#7C6FE0','#1D9E75'];

// /* ─────────────────────────────────────────────────────────────
//    COMPUTE — runs directly from FD.fifi (already filtered by
//    buildFD via date / city filters)
//    ───────────────────────────────────────────────────────────── */
// function fifi_compute(){
//   var rows = FD.fifi || [];
//   var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

//   /* monthly buckets */
//   var mVol    = Array(12).fill(0);
//   var mTatSum = Array(12).fill(0);
//   var mTatCnt = Array(12).fill(0);

//   /* per-type buckets [Resolved, Arranged] */
//   var tc      = [0, 0];
//   var t30     = [0, 0];
//   var t60     = [0, 0];
//   var t60p    = [0, 0];
//   var tatSum  = [0, 0];
//   var tatCnt  = [0, 0];

//   /* status of FIFI rows */
//   var statusMap = {};
//   /* city breakdown */
//   var cityMap   = {};

//   for(var i = 0; i < rows.length; i++){
//     var r   = rows[i];
//     var pv  = fifi_psuVal(r);
//     var tv  = fifi_tatVal(r);
//     var mn  = fifi_dateMonth(r);
//     var ti  = fifi_type(pv);

//     /* monthly volume */
//     if(mn !== null){
//       mVol[mn]++;
//       if(tv !== null){ mTatSum[mn] += tv; mTatCnt[mn]++; }
//     }

//     /* per-type */
//     if(ti >= 0){
//       tc[ti]++;
//       if(tv !== null){
//         tatSum[ti] += tv; tatCnt[ti]++;
//         if(tv <= 30)       t30[ti]++;
//         else if(tv <= 60)  t60[ti]++;
//         else               t60p[ti]++;
//       }
//     }

//     /* IA status of FIFI rows */
//     var sv = D.status_col ? String(r[D.status_col]||'').trim().toUpperCase() : 'UNKNOWN';
//     statusMap[sv] = (statusMap[sv]||0) + 1;

//     /* city */
//     if(D.tpc_col){
//       var city = String(r[D.tpc_col]||'').trim() || 'Unknown';
//       cityMap[city] = (cityMap[city]||0) + 1;
//     }
//   }

//   var total    = rows.length;
//   var totalTat = tatSum[0]+tatSum[1];
//   var totalTatCnt = tatCnt[0]+tatCnt[1];
//   var avgTat   = totalTatCnt > 0 ? (totalTat/totalTatCnt) : 0;

//   /* active months only (for trend line) */
//   var activeMonths=[], activeVol=[], activeTatAvg=[];
//   for(var m=0;m<12;m++){
//     if(mVol[m]>0){
//       activeMonths.push(MONTHS[m]);
//       activeVol.push(mVol[m]);
//       activeTatAvg.push(mTatCnt[m]>0 ? Math.round(mTatSum[m]/mTatCnt[m]) : 0);
//     }
//   }

//   /* city top-5 */
//   var cityArr=[];
//   for(var c in cityMap){ if(cityMap.hasOwnProperty(c)) cityArr.push({k:c,v:cityMap[c]}); }
//   cityArr.sort(function(a,b){return b.v-a.v;});
//   var top5Cities  = cityArr.slice(0,5).map(function(x){return x.k;});
//   var top5Vals    = cityArr.slice(0,5).map(function(x){return x.v;});

//   return {
//     total      : total,
//     avgTat     : Math.round(avgTat),
//     tc         : tc,
//     t30        : t30,   t60     : t60,   t60p     : t60p,
//     tatAvg     : tatSum.map(function(s,i){return tatCnt[i]>0?Math.round(s/tatCnt[i]):0;}),
//     tatCnt     : tatCnt,
//     t30total   : t30[0]+t30[1],
//     t60total   : t60[0]+t60[1],
//     t60ptotal  : t60p[0]+t60p[1],
//     months     : activeMonths,
//     monthVol   : activeVol,
//     monthTatAvg: activeTatAvg,
//     statusMap  : statusMap,
//     top5Cities : top5Cities,
//     top5Vals   : top5Vals
//   };
// }

// /* ─────────────────────────────────────────────────────────────
//    DESTROY old chart instances safely
//    ───────────────────────────────────────────────────────────── */
// function fifi_destroyCharts(){
//   ['fi_pie','fi_trend','fi_grouped','fi_tatavg','fi_status','fi_city'].forEach(function(k){
//     if(FIFI_CHARTS[k]){ FIFI_CHARTS[k].destroy(); FIFI_CHARTS[k]=null; }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    CHART DEFAULTS — reuse your app's dark/light feel
//    ───────────────────────────────────────────────────────────── */
// var FI_GRID  = 'rgba(0,0,0,0.06)';
// var FI_TICK  = '#6B7280';
// var FI_TIP   = { backgroundColor:'#1A1D24', borderColor:'#262930', borderWidth:1,
//                  titleColor:'#E8E9EE', bodyColor:'#9CA3AF' };

// /* ─────────────────────────────────────────────────────────────
//    KPI ROW
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildKPIs(cd){
//   var total = cd.total || 1;
//   function pct(n){ return total>0 ? (n/total*100).toFixed(1)+'%' : '—'; }

//   var t30pct  = pct(cd.t30total);
//   var t60ppct = pct(cd.t60ptotal);
//   var resolvd = cd.tc[0];
//   var arranged= cd.tc[1];

// var cards = [
//   { id:'fi-k-total',   icon:'<span id="nicon"><i class="fa-solid fa-handshake"></i></span>',       label:'Total FIFI',        val: total,          sub: 'of '+((FD.total||[]).length)+' total cases',  color:'#7C6FE0' },
//   { id:'fi-k-res',     icon:'<span id="nicon"><i class="fa-solid fa-circle-check"></i></span>',    label:'Resolved by FIFI',  val: resolvd,        sub: pct(resolvd),                                  color:'#1D9E75' },
//   { id:'fi-k-arr',     icon:'<span id="nicon"><i class="fa-solid fa-clipboard-list"></i></span>',  label:'Arranged by FIFI',  val: arranged,       sub: pct(arranged),                                 color:'#3B82F6' },
//   { id:'fi-k-avgtat',  icon:'<span id="nicon"><i class="fa-solid fa-stopwatch"></i></span>',       label:'Avg TAT',           val: cd.avgTat+' d',  sub: 'across all FIFI rows',                        color:'#E8A020' },
//   { id:'fi-k-t30',     icon:'<span id="nicon"><i class="fa-solid fa-circle"></i></span>',          label:'Within 30 days',    val: cd.t30total,    sub: t30pct+' fast',                                color:'#1D9E75' },
//   { id:'fi-k-t60p',    icon:'<span id="nicon"><i class="fa-solid fa-circle-dot"></i></span>',      label:'Over 60 days',      val: cd.t60ptotal,    sub: t60ppct+' at risk',                            color:'#E05A30' },
// ];
//   var html = '';
//   cards.forEach(function(c){
//     html += '<div class="fi-kpi" style="border-top:2px solid '+c.color+'">'
//           +   '<div class="fi-kpi-icon">'+c.icon+'</div>'
//           +   '<div class="fi-kpi-label">'+c.label+'</div>'
//           +   '<div class="fi-kpi-val" style="color:'+c.color+'">'+c.val+'</div>'
//           +   '<div class="fi-kpi-sub">'+c.sub+'</div>'
//           + '</div>';
//   });
//   document.getElementById('fi-kpi-row').innerHTML = html;
// }

// /* ─────────────────────────────────────────────────────────────
//    PIE — type share
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildPie(cd){
//   var total = cd.total || 1;
//   /* legend */
//   var lg = FIFI_TYPES.map(function(t,i){
//     return '<span class="fi-leg"><span class="fi-leg-sq" style="background:'+FIFI_COLORS[i]+'"></span>'
//           + t+' — '+cd.tc[i]+' ('+Math.round(cd.tc[i]/total*100)+'%)</span>';
//   }).join('');
//   document.getElementById('fi-pie-legend').innerHTML = lg;

//   FIFI_CHARTS.fi_pie = new Chart(document.getElementById('fi-pie'),{
//     type:'doughnut',
//     data:{
//       labels: FIFI_TYPES,
//       datasets:[{ data:cd.tc, backgroundColor:FIFI_COLORS, borderWidth:3, borderColor:'#fff', hoverBorderColor:'#fff' }]
//     },
//     options:{
//       responsive:true, maintainAspectRatio:false, cutout:'62%',
//       plugins:{ legend:{display:false}, tooltip:Object.assign({},FI_TIP,{callbacks:{
//         label:function(c){ return ' '+c.label+': '+c.raw+' ('+Math.round(c.raw/total*100)+'%)'; }
//       }})}
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    TREND — monthly volume + avg TAT (dual axis)
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildTrend(cd){
//   FIFI_CHARTS.fi_trend = new Chart(document.getElementById('fi-trend'),{
//     type:'line',
//     data:{
//       labels: cd.months,
//       datasets:[
//         { label:'FIFI cases', data:cd.monthVol,    borderColor:'#7C6FE0', backgroundColor:'rgba(124,111,224,.1)',
//           tension:.4, fill:true,  yAxisID:'y',  pointRadius:4, pointBackgroundColor:'#7C6FE0', borderWidth:2 },
//         { label:'Avg TAT (d)', data:cd.monthTatAvg, borderColor:'#E05A30', borderDash:[5,4],
//           tension:.4, fill:false, yAxisID:'y2', pointRadius:4, pointBackgroundColor:'#E05A30', borderWidth:2 }
//       ]
//     },
//     options:{
//       responsive:true, maintainAspectRatio:false,
//       interaction:{ mode:'index', intersect:false },
//       plugins:{ legend:{display:false}, tooltip:FI_TIP },
//       scales:{
//         x :{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID} },
//         y :{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID}, beginAtZero:true,
//              title:{display:true,text:'Cases',color:FI_TICK,font:{size:10}} },
//         y2:{ position:'right', ticks:{color:'#E05A30',font:{size:11}}, grid:{drawOnChartArea:false},
//              title:{display:true,text:'TAT days',color:'#E05A30',font:{size:10}} }
//       }
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    GROUPED BAR — resolution type × TAT bucket
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildGrouped(cd){
//   FIFI_CHARTS.fi_grouped = new Chart(document.getElementById('fi-grouped'),{
//     type:'bar',
//     data:{
//       labels: FIFI_TYPES,
//       datasets:[
//         { label:'≤ 30 days',  data:cd.t30,  backgroundColor:'#1D9E75' },
//         { label:'31–60 days', data:cd.t60,  backgroundColor:'#E8A020' },
//         { label:'60+ days',   data:cd.t60p, backgroundColor:'#E05A30' }
//       ]
//     },
//     options:{
//       responsive:true, maintainAspectRatio:false,
//       plugins:{ legend:{display:false}, tooltip:FI_TIP },
//       scales:{
//         x:{ ticks:{color:FI_TICK,font:{size:12},autoSkip:false}, grid:{color:FI_GRID} },
//         y:{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID}, beginAtZero:true }
//       }
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    HORIZONTAL BAR — avg TAT per type
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildTatAvg(cd){
//   FIFI_CHARTS.fi_tatavg = new Chart(document.getElementById('fi-tatavg'),{
//     type:'bar',
//     data:{
//       labels: FIFI_TYPES,
//       datasets:[{
//         label:'Avg TAT (days)',
//         data: cd.tatAvg,
//         backgroundColor: FIFI_COLORS,
//         borderRadius: 4
//       }]
//     },
//     options:{
//       indexAxis:'y',
//       responsive:true, maintainAspectRatio:false,
//       plugins:{ legend:{display:false}, tooltip:Object.assign({},FI_TIP,{callbacks:{
//         label:function(c){ return ' Avg TAT: '+c.raw+' days'; }
//       }})},
//       scales:{
//         x:{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID}, beginAtZero:true,
//             title:{display:true,text:'Days',color:FI_TICK,font:{size:10}} },
//         y:{ ticks:{color:FI_TICK,font:{size:12}}, grid:{color:FI_GRID} }
//       }
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    PIE — IA status of FIFI rows  (Cleared / Hold / etc.)
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildStatus(cd){
//   var labels=[], vals=[], colors=[];
//   var colorMap={
//     CLEARED:'#16A34A', HOLD:'#D97706', CLOSED:'#1E5FA8',
//     HIT:'#C8102E', DUPLICATE:'#7C3AED', CANCEL:'#6B7280'
//   };
//   for(var k in cd.statusMap){
//     if(cd.statusMap.hasOwnProperty(k)){
//       labels.push(k); vals.push(cd.statusMap[k]);
//       colors.push(colorMap[k]||'#9CA3AF');
//     }
//   }
//   /* legend */
//   var total = cd.total||1;
//   var lg = labels.map(function(l,i){
//     return '<span class="fi-leg"><span class="fi-leg-sq" style="background:'+colors[i]+'"></span>'
//           + l+' '+vals[i]+' ('+Math.round(vals[i]/total*100)+'%)</span>';
//   }).join('');
//   document.getElementById('fi-status-legend').innerHTML = lg;

//   FIFI_CHARTS.fi_status = new Chart(document.getElementById('fi-status'),{
//     type:'doughnut',
//     data:{
//       labels:labels,
//       datasets:[{ data:vals, backgroundColor:colors, borderWidth:3, borderColor:'#fff' }]
//     },
//     options:{
//       responsive:true, maintainAspectRatio:false, cutout:'58%',
//       plugins:{ legend:{display:false}, tooltip:FI_TIP }
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    HORIZONTAL BAR — top 5 cities
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildCity(cd){
//   if(!D.tpc_col || cd.top5Cities.length===0){
//     document.getElementById('fi-city-panel').style.display='none';
//     return;
//   }
//   document.getElementById('fi-city-panel').style.display='block';

//   FIFI_CHARTS.fi_city = new Chart(document.getElementById('fi-city'),{
//     type:'bar',
//     data:{
//       labels: cd.top5Cities,
//       datasets:[{
//         label:'FIFI cases',
//         data: cd.top5Vals,
//         backgroundColor:'#7C6FE0',
//         borderRadius:4
//       }]
//     },
//     options:{
//       indexAxis:'y',
//       responsive:true, maintainAspectRatio:false,
//       plugins:{ legend:{display:false}, tooltip:FI_TIP },
//       scales:{
//         x:{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID}, beginAtZero:true },
//         y:{ ticks:{color:FI_TICK,font:{size:11}}, grid:{color:FI_GRID} }
//       }
//     }
//   });
// }

// /* ─────────────────────────────────────────────────────────────
//    STACKED TAT SUMMARY BAR  (pure HTML, no Chart.js)
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildTatStack(cd){
//   var tot = cd.t30total + cd.t60total + cd.t60ptotal || 1;
//   var p30  = Math.round(cd.t30total /tot*100);
//   var p60  = Math.round(cd.t60total /tot*100);
//   var p60p = 100 - p30 - p60;

//   document.getElementById('fi-tat-stack').innerHTML =
//       '<div class="fi-tatseg" style="flex:'+p30+';background:#1D9E75">'+p30+'%</div>'
//     + '<div class="fi-tatseg" style="flex:'+p60+';background:#E8A020">'+p60+'%</div>'
//     + '<div class="fi-tatseg" style="flex:'+p60p+';background:#E05A30">'+p60p+'%</div>';

//   var mx = Math.max(cd.t30total, cd.t60total, cd.t60ptotal)||1;
//   function br(label,val,color){
//     var w = Math.round(val/mx*100);
//     return '<div class="fi-brow">'
//           + '<span class="fi-brow-lbl">'+label+'</span>'
//           + '<div class="fi-brow-bg"><div class="fi-brow-fill" style="width:'+w+'%;background:'+color+'">'+val+'</div></div>'
//           + '</div>';
//   }
//   document.getElementById('fi-tat-bars').innerHTML =
//       br('≤ 30 days', cd.t30total, '#1D9E75')
//     + br('31–60 days', cd.t60total, '#E8A020')
//     + br('60+ days',  cd.t60ptotal,'#E05A30');
// }

// /* ─────────────────────────────────────────────────────────────
//    INSIGHTS — mirrors your existing card-style
//    ───────────────────────────────────────────────────────────── */
// function fifi_buildInsights(cd){
//   var total = cd.total||1;
//   var trend = '—';
//   if(cd.monthTatAvg.length > 1){
//     var first = cd.monthTatAvg[0], last = cd.monthTatAvg[cd.monthTatAvg.length-1];
//     trend = last > first ? '↑ TAT worsening' : '↓ TAT improving';
//   }
//   var topType = cd.tc[0] >= cd.tc[1] ? FIFI_TYPES[0] : FIFI_TYPES[1];

//   var cards = [
//     { title:'Dominant type',    val:topType,                                sub:Math.round(Math.max(cd.tc[0],cd.tc[1])/total*100)+'% of FIFI cases' },
//     { title:'High-TAT exposure',val:Math.round(cd.t60ptotal/total*100)+'% over 60d', sub:cd.t60ptotal+' cases need attention' },
//     { title:'Fast resolution',  val:Math.round(cd.t30total/total*100)+'% within 30d',sub:cd.t30total+' cases cleared quickly' },
//     { title:'TAT trend',        val:cd.avgTat+' days avg',                  sub:trend }
//   ];

//   var html = '';
//   cards.forEach(function(c){
//     html += '<div class="fi-insight">'
//           +   '<div class="fi-insight-title">'+c.title+'</div>'
//           +   '<div class="fi-insight-val">'+c.val+'</div>'
//           +   '<div class="fi-insight-sub">'+c.sub+'</div>'
//           + '</div>';
//   });
//   document.getElementById('fi-insights').innerHTML = html;
// }

// /* ─────────────────────────────────────────────────────────────
//    MAIN ENTRY — called by goPage('fifi')
//    ───────────────────────────────────────────────────────────── */
// function buildFifiPage(){
//   if(!D || !(FD.fifi)) return;

//   fifi_destroyCharts();

//   /* no FIFI rows → show empty state */
//   if(FD.fifi.length === 0){
//     document.getElementById('fi-empty').style.display  = 'block';
//     document.getElementById('fi-content').style.display = 'none';
//     return;
//   }
//   document.getElementById('fi-empty').style.display   = 'none';
//   document.getElementById('fi-content').style.display = 'block';

//   var cd = fifi_compute();

//   fifi_buildKPIs(cd);
//   fifi_buildPie(cd);
//   fifi_buildTrend(cd);
//   fifi_buildGrouped(cd);
//   fifi_buildTatAvg(cd);
//   fifi_buildStatus(cd);
//   fifi_buildCity(cd);
//   fifi_buildTatStack(cd);
//   fifi_buildInsights(cd);
// }








