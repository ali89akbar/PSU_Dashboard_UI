# app.py  ── full fixed version
from flask import Flask, request, jsonify, send_from_directory
from db import SessionLocal, CaseRecord, engine
from flask_cors import CORS
import pandas as pd
import numpy as np
import io, re, os
from datetime import datetime
from collections import defaultdict
from db import SessionLocal, CaseRecord, engine, init_db
from pymysql.err import IntegrityError

# Call once on startup
init_db()
app = Flask(__name__, static_folder='frontend/dist', static_url_path='/')
CORS(app)

# ─── JSON serializer ─────────────────────────────────────────────────────────
def json_safe(obj):
    if isinstance(obj, dict):   return {k: json_safe(v) for k, v in obj.items()}
    if isinstance(obj, list):   return [json_safe(v) for v in obj]
    if isinstance(obj, (np.integer,)):  return int(obj)
    if isinstance(obj, (np.floating,)): return float(obj)
    if isinstance(obj, np.ndarray):     return obj.tolist()
    if isinstance(obj, datetime):       return obj.strftime('%Y-%m-%d %H:%M:%S')
    if isinstance(obj, float) and (np.isnan(obj) or np.isinf(obj)): return None
    return obj

# ─── Normalize ───────────────────────────────────────────────────────────────
def norm(s):
    return re.sub(r'\s+', ' ', str(s).strip().upper())

# ─── Find column ─────────────────────────────────────────────────────────────
def find_col(columns, *candidates):
    normed = [norm(c) for c in columns]
    for cand in candidates:
        c = norm(cand)
        if c in normed:
            return columns[normed.index(c)]
        for i, col in enumerate(normed):
            if c in col or col in c:
                return columns[i]
    return None

# ─── Parse datetime ──────────────────────────────────────────────────────────
def parse_dt(val):
    if not val or str(val).strip() in ('', 'nan', 'NaT', 'NONE', 'None'):
        return None
    s = str(val).strip()
    fmts = [
        '%d/%m/%Y %H:%M',    '%d/%m/%Y %H:%M:%S',
        '%m/%d/%Y %H:%M',    '%m/%d/%Y %H:%M:%S',
        '%Y-%m-%d %H:%M',    '%Y-%m-%d %H:%M:%S',
        '%d-%m-%Y %H:%M',    '%d-%m-%Y %H:%M:%S',
        '%d/%m/%Y %I:%M %p', '%m/%d/%Y %I:%M %p',
        '%d/%m/%Y',          '%m/%d/%Y',          '%Y-%m-%d',
    ]
    for fmt in fmts:
        try: return datetime.strptime(s, fmt)
        except: pass
    return None

# ─── Parse TAT to minutes ─────────────────────────────────────────────────────
def parse_tat(val):
    if val is None: return None
    if isinstance(val, (int, float)):
        return None if (isinstance(val, float) and np.isnan(val)) else float(val)
    s = str(val).strip().lower()
    if not s or s == 'nan': return None
    hms = re.match(r'^(\d+):(\d+)(?::(\d+))?$', s)
    if hms: return int(hms.group(1)) * 60 + int(hms.group(2))
    num = re.match(r'([\d.]+)\s*(min|hr|hour|h|m)?', s)
    if num:
        n = float(num.group(1))
        if (num.group(2) or '').startswith('h'): n *= 60
        return n
    return None

# ─── Minutes → "2h 14m" string ───────────────────────────────────────────────
def mins_to_str(m):
    if m is None: return ''
    if m < 0:     return '0m'
    h, mn = int(m // 60), int(m % 60)
    return f'{h}h {mn}m' if h else f'{mn}m'

# ─── Diff minutes ────────────────────────────────────────────────────────────
def diff_mins(dt1, dt2):
    if dt1 and dt2:
        return round(max((dt2 - dt1).total_seconds() / 60, 0), 2)
    return None

# ─── TAT bucket ──────────────────────────────────────────────────────────────
def tat_bucket(vals):
    b = {'0-15 min':0,'16-30 min':0,'31-45 min':0,
         '46-60 min':0,'61-90 min':0,'91-120 min':0,'>120 min':0}
    for t in vals:
        if t is None or t < 0: continue
        if   t <= 15:  b['0-15 min']   += 1
        elif t <= 30:  b['16-30 min']  += 1
        elif t <= 45:  b['31-45 min']  += 1
        elif t <= 60:  b['46-60 min']  += 1
        elif t <= 90:  b['61-90 min']  += 1
        elif t <= 120: b['91-120 min'] += 1
        else:          b['>120 min']   += 1
    return b


# ════════════════════════════════════════════════════════════════════════════
#  TAT CALCULATION  (updated — uses hold response times)
#
#  Employee TAT = only time employee is actively working (holds excluded)
#  Hold TAT     = only time case is sitting in hold (employee not working)
#
#  Scenario A – No holds:
#    EMP  = PSU_END − ASSIGN
#    HOLD = 0
#
#  Scenario B – 1st hold only:
#    EMP  = (HOLD1_TIME − ASSIGN) + (PSU_END − HOLD1_RESPONSE_TIME)
#    HOLD = HOLD1_RESPONSE_TIME − HOLD1_TIME
#
#  Scenario C – 2nd hold only:
#    EMP  = (HOLD2_TIME − ASSIGN) + (PSU_END − HOLD2_RESPONSE_TIME)
#    HOLD = HOLD2_RESPONSE_TIME − HOLD2_TIME
#
#  Scenario D – Both holds:
#    EMP  = (HOLD1_TIME − ASSIGN)
#           + (HOLD2_TIME − HOLD1_RESPONSE_TIME)
#           + (PSU_END − HOLD2_RESPONSE_TIME)
#    HOLD = (HOLD1_RESPONSE_TIME − HOLD1_TIME)
#           + (HOLD2_RESPONSE_TIME − HOLD2_TIME)
# ════════════════════════════════════════════════════════════════════════════
def calc_tat(a_dt, h1_dt, h1r_dt, h2_dt, h2r_dt, ps_dt):
    """
    a_dt   = Case Assign datetime
    h1_dt  = 1st Hold datetime
    h1r_dt = 1st Hold Response datetime  (hold resolved, case returned)
    h2_dt  = 2nd Hold datetime
    h2r_dt = 2nd Hold Response datetime
    ps_dt  = PSU Remarks Time (case completed)

    Returns (emp_tat_mins, hold_tat_mins, scenario_label)
    """
    if not a_dt:
        return None, None, 'NO_ASSIGN_DATE'

    if not ps_dt:
        return None, None, 'INCOMPLETE'

    # ── Scenario D: both holds, both responses ────────────────────────────────
    if h1_dt and h1r_dt and h2_dt and h2r_dt:
        seg1 = diff_mins(a_dt,    h1_dt)   or 0   # assign → hold1
        seg2 = diff_mins(h1r_dt,  h2_dt)   or 0   # hold1 resolved → hold2
        seg3 = diff_mins(h2r_dt,  ps_dt)   or 0   # hold2 resolved → psu done
        emp_tat  = round(seg1 + seg2 + seg3, 2)

        hold1_dur = diff_mins(h1_dt, h1r_dt) or 0
        hold2_dur = diff_mins(h2_dt, h2r_dt) or 0
        hold_tat  = round(hold1_dur + hold2_dur, 2)
        return emp_tat, hold_tat, 'TWO_HOLDS'

    # ── Scenario B: 1st hold only ─────────────────────────────────────────────
    elif h1_dt and h1r_dt:
        seg1 = diff_mins(a_dt,   h1_dt)  or 0
        seg2 = diff_mins(h1r_dt, ps_dt)  or 0
        emp_tat  = round(seg1 + seg2, 2)
        hold_tat = round(diff_mins(h1_dt, h1r_dt) or 0, 2)
        return emp_tat, hold_tat, 'ONE_HOLD_1ST'

    # ── Scenario C: 2nd hold only ─────────────────────────────────────────────
    elif h2_dt and h2r_dt:
        seg1 = diff_mins(a_dt,   h2_dt)  or 0
        seg2 = diff_mins(h2r_dt, ps_dt)  or 0
        emp_tat  = round(seg1 + seg2, 2)
        hold_tat = round(diff_mins(h2_dt, h2r_dt) or 0, 2)
        return emp_tat, hold_tat, 'ONE_HOLD_2ND'

    # ── Scenario A: no holds ──────────────────────────────────────────────────
    else:
        emp_tat = diff_mins(a_dt, ps_dt)
        return emp_tat, 0.0, 'NO_HOLD'

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/api/upload', methods=['POST'])
def upload():
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400

    file  = request.files['file']
    fname = file.filename.lower()

    try:
        raw = file.read()

        if fname.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(raw), dtype=str)
            first_col = str(df.columns[0]).strip()
            if first_col.upper() in ('UNITED BANK LIMITED', 'UBL', '') or \
               sum(1 for c in list(df.columns)[:3] if str(c).startswith('Unnamed')) >= 2:
                df = pd.read_csv(io.BytesIO(raw), dtype=str, header=1)

        elif fname.endswith(('.xlsx', '.xls')):
            # Probe first 3 rows to detect merged title row
            probe = pd.read_excel(io.BytesIO(raw), dtype=str, header=None, nrows=3)
            known = {'S.NO','TPC','TYPE','CURR','TAT','PSU REMARKS',
                     'CASE ASSIGNED TO','INITIAL ASSESSMENT'}
            row0_vals = [str(v).strip().upper() for v in probe.iloc[0].tolist()
                         if str(v).strip() not in ('', 'nan')]
            row1_vals = [str(v).strip().upper() for v in probe.iloc[1].tolist()
                         if str(v).strip() not in ('', 'nan')]
            row1_match = sum(1 for v in row1_vals
                             if any(kh in v for kh in known))
            row0_match = sum(1 for v in row0_vals
                             if any(kh in v for kh in known))
            if row1_match > row0_match:
                df = pd.read_excel(io.BytesIO(raw), dtype=str, header=1)
            else:
                df = pd.read_excel(io.BytesIO(raw), dtype=str, header=0)
        else:
            return jsonify({'error': 'Use .csv, .xlsx or .xls'}), 400

    except Exception as e:
        return jsonify({'error': str(e)}), 400

    # ── Clean columns ─────────────────────────────────────────────────────────
    df.columns = [str(c).strip() for c in df.columns]
    # Drop Unnamed or fully-empty columns
    df = df.loc[:, ~df.columns.str.match(r'^Unnamed')]
    df = df.dropna(axis=1, how='all')
    df = df.fillna('')
    cols = list(df.columns)

    # ── Detect columns ────────────────────────────────────────────────────────
    ia_col        = find_col(cols, 'INITIAL ASSESSMENT (HIT / CLEARED)', 'INITIAL ASSESSMENT (HIT / CLEARED)', 'ASSESSMENT')
    tat_col       = find_col(cols, 'TAT')
    psu_col       = find_col(cols, 'PSU REMARKS')
    psu_time_col  = find_col(cols, 'PSU REMARKS TIME')
    tpc_col       = find_col(cols, 'TPC')
    date_col      = find_col(cols, 'CASE ASSIGN DATE AND TIME', 'CASE ASSIGN DATE', 'ASSIGN DATE AND TIME')
    hold1_col     = find_col(cols, '1ST HOLD REASON', 'FIRST HOLD REASON')
    hold1t_col    = find_col(cols, '1ST HOLD TIME',   'FIRST HOLD TIME')
    hold2_col     = find_col(cols, '2ND HOLD REASON', 'SECOND HOLD REASON')
    hold2t_col    = find_col(cols, '2ND HOLD TIME',   'SECOND HOLD TIME')
    emp_col       = find_col(cols, 'CASE ASSIGNED TO', 'ASSIGNED TO')
    btype_col     = find_col(cols, 'Business Type', 'BUSINESSTYPE')
    type_col      = find_col(cols, 'TYPE','type')
    curr_col      = find_col(cols, 'CURR', 'CURRENCY')
    caseid_col    = find_col(cols, 'SYSTEM CASE ID', 'CASE ID')
    recv_col      = find_col(cols, 'CASE RECEIPT DATE', 'RECEIPT DATE')
    hold1r_col = find_col(cols, '1ST HOLD RESPONSE TIME', 'FIRST HOLD RESPONSE TIME')
    hold2r_col = find_col(cols, '2ND HOLD RESPONSE TIME', 'SECOND HOLD RESPONSE TIME')

    rows = df.to_dict(orient='records')

    for r in rows:
        a_dt  = parse_dt(r.get(date_col,     '')) if date_col     else None
        h1_dt = parse_dt(r.get(hold1t_col,   '')) if hold1t_col   else None
        h2_dt = parse_dt(r.get(hold2t_col,   '')) if hold2t_col   else None
        ps_dt = parse_dt(r.get(psu_time_col, '')) if psu_time_col else None
        h1r_dt = parse_dt(r.get(hold1r_col, '')) if hold1r_col else None
        h2r_dt = parse_dt(r.get(hold2r_col, '')) if hold2r_col else None

        r['_psu_time'] = ps_dt
        r['_assign_dt'] = a_dt
        r['_tat_raw']   = parse_tat(r.get(tat_col, '')) if tat_col else None

        emp_tat, hold_tat, scenario = calc_tat(a_dt, h1_dt, h1r_dt, h2_dt, h2r_dt, ps_dt)


        r['_emp_tat']  = emp_tat
        r['_hold_tat'] = hold_tat
        r['_scenario'] = scenario

        # These appear as real columns in the table
        r['EMPLOYEE_TAT'] = mins_to_str(emp_tat)
        r['HOLD_TAT']     = mins_to_str(hold_tat)
        r['TAT_SCENARIO'] = scenario

    # ── Status helpers ────────────────────────────────────────────────────────
    def ia(r):
        return str(r.get(ia_col, '') or '').strip().upper() if ia_col else ''

    def psu_val(r):
        return str(r.get(psu_col, '') or '').strip().upper() if psu_col else ''

    def psu_remarks(r):
        return str(r.get(psu_col, '')).strip().upper()
    def hold1(r):
        return str(r.get(hold1_col, '')).strip()


    def hold2(r):
        return str(r.get(hold2_col, '')).strip()

    # ── CLEARED ─────────────────────────────────────────────
    cleared_values = (
    'CLEARED',
    'CL ISSUED DIRECTLY',
    'CL ISSUED AFTER TPC',
    'CL ISSUED AFTER CG',
    'CL ISSUED AFTER TPC/CG',
    'RESOLVED BY FIFI',
    'CL ISSUED AFTER FIFI/CG'
)

    cleared = [
    r for r in rows
    if psu_val(r) in cleared_values
]


# ── HOLD ────────────────────────────────────────────────
    hold_rows = [
    r for r in rows
    if (
        psu_val(r) == ''
        and (
            hold1(r) != ''
            or hold2(r) != ''
        )
    )
]
# ── CLOSED ──────────────────────────────────────────────
    closed = [
    r for r in rows
    if ia(r) in ('CLOSED', 'CANCEL')
]


# ── HIT ─────────────────────────────────────────────────
    hit = [
    r for r in rows
    if ia(r) == 'HIT'
]
    duplicate = [r for r in rows if ia(r) == 'DUPLICATE']

# ── Assessment buckets ────────────────────────────────────────────────────
    # cleared   = [r for r in rows if ia(r) == 'CLEARED']
    # hold_rows = [r for r in rows if ia(r) == 'HOLD']
    # closed    = [r for r in rows if ia(r) in ('CLOSED', 'CANCEL')]
    # hit       = [r for r in rows if ia(r) == 'HIT']
    # duplicate = [r for r in rows if ia(r) == 'DUPLICATE']

    # ── FLOD / SLOD classification ────────────────────────────────────────────
    # Both FLOD and SLOD ONLY apply to rows where INITIAL ASSESSMENT == 'HOLD'
    #
    # FLOD = HOLD  +  1st hold reason filled  +  2nd hold reason empty
    # SLOD = HOLD  +  2nd hold reason filled  (1st may or may not be filled)
    #
    # If both hold reasons are filled → SLOD  (2nd hold takes precedence)
    # HIT cases are NOT included in either — they are their own bucket

    def has_h1(r):
        if not hold1_col:
            return False
        v = str(r.get(hold1_col, '') or '').strip()
        return bool(v and v.lower() not in ('nan', ''))

    def has_h2(r):
        if not hold2_col:
            return False
        v = str(r.get(hold2_col, '') or '').strip()
        return bool(v and v.lower() not in ('nan', ''))

    def has_psu(r):
        if not psu_time_col:          # ← use PSU REMARKS TIME not PSU REMARKS
            return False              #   because PSU TIME = case completed
        v = str(r.get(psu_time_col, '') or '').strip()
        return bool(v and v.lower() not in ('nan', ''))

    # FLOD:
    #   INITIAL ASSESSMENT == HOLD
    #   AND 1st hold reason filled
    #   AND 2nd hold reason empty
    #   AND PSU Remarks Time empty  (case not yet completed)
    hold_flod = [
        r for r in rows
        if ia(r) == 'HOLD'
        and has_h1(r)
        and not has_h2(r)
        and not has_psu(r)
    ]

    # SLOD:
    #   INITIAL ASSESSMENT == HOLD
    #   AND 2nd hold reason filled  (with or without 1st)
    #   AND PSU Remarks Time empty  (case not yet completed)
    hold_slod = [
        r for r in rows
        if ia(r) == 'HOLD'
        and has_h2(r)
        and not has_psu(r)
    ]
    # ── PSU remarks buckets ───────────────────────────────────────────────────
    cl_direct  = [r for r in rows if 'CL ISSUED DIRECTLY'    in psu_val(r)]
    fifi       = [r for r in rows if 'RESOLVED BY FIFI'      in psu_val(r)
                                  or 'ARRANGED BY FIFI'      in psu_val(r)]
    cl_cg      = [r for r in rows if 'CL ISSUED AFTER CG'    in psu_val(r)
                                  and 'TPC' not in psu_val(r)]
    cl_tpc     = [r for r in rows if 'CL ISSUED AFTER TPC'   in psu_val(r)
                                  and '/CG' not in psu_val(r)]
    cl_tpc_cg  = [r for r in rows if 'CL ISSUED AFTER TPC/CG' in psu_val(r)]

    #  Raw TAT buckets 
    tat30  = [r for r in rows if r['_tat_raw'] is not None and r['_tat_raw'] <= 30]
    tat60  = [r for r in rows if r['_tat_raw'] is not None and 30 < r['_tat_raw'] <= 60]
    tat60p = [r for r in rows if r['_tat_raw'] is not None and r['_tat_raw'] > 60]

    
    
    #  Analytics 
    
    
    # Assessment distribution
    ia_dist = {}
    for r in rows:
    # exclude cancelled / duplicate / closed
        final_status = str(r.get('INITIAL ASSESSMENT (HIT / CLEARED)', '') or '').strip().upper()
        if final_status in ('CANCEL', 'DUPLICATE', 'CLOSED'):
            continue
        v = psu_remarks(r) or 'UNKNOWN'
        ia_dist[v] = ia_dist.get(v, 0) + 1
        
    # PSU remarks distributions
    psu_dist = {}
    psu_cleared_dist = {}

    cleared_values = (
    'CL ISSUED DIRECTLY',
    'CL ISSUED AFTER TPC',
    'CL ISSUED AFTER CG',
    'CL ISSUED AFTER TPC/CG',
    'RESOLVED BY FIFI',
    'CL ISSUED AFTER FIFI/CG'
)

    for r in rows:

        v = str(r.get(psu_col, '') or '').strip()

        if v.lower() == 'nan' or v == '':
            v = 'Not Specified'

    # ── total PSU distribution ──
        psu_dist[v] = psu_dist.get(v, 0) + 1

    # ── CLEARED based ONLY on PSU ──
        if v in cleared_values:
            psu_cleared_dist[v] = psu_cleared_dist.get(v, 0) + 1
    # PSU cleared sub-bucket counts (for KPI cards)
    psu_bucket_counts = {
        'CL_ISSUED_DIRECTLY':    len(cl_direct),
        'RESOLVED_BY_FIFI':      len(fifi),
        'CL_ISSUED_AFTER_CG':    len(cl_cg),
        'CL_ISSUED_AFTER_TPC':   len(cl_tpc),
        'CL_ISSUED_AFTER_TPCCG': len(cl_tpc_cg),
    }

    # Hold reason distributions
    hold1_dist, hold2_dist = {}, {}
    if hold1_col:
        for r in rows:
            v = str(r.get(hold1_col, '') or '').strip()
            if v and v.lower() not in ('nan', ''):
                hold1_dist[v] = hold1_dist.get(v, 0) + 1
    if hold2_col:
        for r in rows:
            v = str(r.get(hold2_col, '') or '').strip()
            if v and v.lower() not in ('nan', ''):
                hold2_dist[v] = hold2_dist.get(v, 0) + 1

    # TPC city distribution
    tpc_dist = {}
    tpc_hold_dist = {}   # per-city hold counts

    if tpc_col:
        for r in rows:
            v = str(r.get(tpc_col, '') or '').strip() or 'Unknown'
            if v.lower() == 'nan': v = 'Unknown'
            tpc_dist[v] = tpc_dist.get(v, 0) + 1

        # hold breakdown per city
            if v not in tpc_hold_dist:
                tpc_hold_dist[v] = {
                'total':      0,
                'hold1':      0,   # has 1st hold reason
                'hold2':      0,   # has 2nd hold reason
                'any_hold':   0,   # has either hold
                'cleared':    0,
                'hit':        0,
                'closed':     0,
                'duplicate':  0,
                }
            d = tpc_hold_dist[v]
            d['total'] += 1

            ia_val = ia(r)
            if ia_val == 'CLEARED':             d['cleared']   += 1
            elif ia_val == 'HIT':               d['hit']       += 1
            elif ia_val in ('CLOSED','CANCEL'): d['closed']    += 1
            elif ia_val == 'DUPLICATE':         d['duplicate'] += 1

            h1_val = str(r.get(hold1_col, '') or '').strip() if hold1_col else ''
            h2_val = str(r.get(hold2_col, '') or '').strip() if hold2_col else ''
            has_h1 = bool(h1_val and h1_val.lower() not in ('nan', ''))
            has_h2 = bool(h2_val and h2_val.lower() not in ('nan', ''))
            if has_h1: d['hold1'] += 1
            if has_h2: d['hold2'] += 1
            if has_h1 or has_h2: d['any_hold'] += 1

    hour_dist = {str(h).zfill(2) + ':00': 0 for h in range(24)}
    for r in rows:
        if r['_assign_dt']:
            h = str(r['_assign_dt'].hour).zfill(2) + ':00'
            hour_dist[h] = hour_dist.get(h, 0) + 1

    tat_bkts = {'0-15 min':0,'16-30 min':0,'31-45 min':0,
                '46-60 min':0,'61-90 min':0,'91-120 min':0,'>120 min':0}
    for r in rows:
        t = r['_tat_raw']
        if t is None: continue
        if   t <= 15:  tat_bkts['0-15 min']   += 1
        elif t <= 30:  tat_bkts['16-30 min']  += 1
        elif t <= 45:  tat_bkts['31-45 min']  += 1
        elif t <= 60:  tat_bkts['46-60 min']  += 1
        elif t <= 90:  tat_bkts['61-90 min']  += 1
        elif t <= 120: tat_bkts['91-120 min'] += 1
        else:          tat_bkts['>120 min']   += 1

    emp_tats  = [r['_emp_tat']  for r in rows if r['_emp_tat']  is not None]
    hold_tats = [r['_hold_tat'] for r in rows
                 if r['_hold_tat'] is not None and r['_hold_tat'] > 0]
    emp_tat_bkts  = tat_bucket(emp_tats)
    hold_tat_bkts = tat_bucket(hold_tats)
    avg_emp_tat   = round(float(np.mean(emp_tats)),  1) if emp_tats  else None
    avg_hold_tat  = round(float(np.mean(hold_tats)), 1) if hold_tats else None

    # ── Per-employee TAT summary with per-case detail ─────────────────────────
    emp_tat_summary = {}
    if emp_col:
        eg = defaultdict(list)
        for r in rows:
            name = str(r.get(emp_col, '') or '').strip() or 'Unknown'
            if r['_emp_tat'] is not None:
                eg[name].append({
                    'case_id':      str(r.get(caseid_col, '') or '') if caseid_col else '',
                    'assign_time':  r['_assign_dt'].strftime('%d/%m/%Y %H:%M') if r['_assign_dt'] else '',
                    'emp_tat':      r['_emp_tat'],
                    'hold_tat':     r['_hold_tat'],
                    'emp_tat_str':  r['EMPLOYEE_TAT'],
                    'hold_tat_str': r['HOLD_TAT'],
                    'status':       ia(r),
                    'scenario':     r['_scenario'],
                    'psu_remark':   str(r.get(psu_col, '') or '') if psu_col else '',
                    'tpc':          str(r.get(tpc_col, '') or '') if tpc_col else '',
                    'psu_time':      r['_psu_time'].strftime('%d/%m/%Y %H:%M') if r['_psu_time'] else '',
                })
        for name, cases in eg.items():
            tats = [c['emp_tat'] for c in cases]
            emp_tat_summary[name] = {
                'total_cases': int(len(cases)),
                'avg':         round(float(np.mean(tats)), 1),
                'min':         round(float(np.min(tats)),  1),
                'max':         round(float(np.max(tats)),  1),
                'cases':       cases,   # full case-by-case breakdown
            }

    # Scenario distribution
    scenario_dist = {}
    for r in rows:
        s = r['_scenario']
        scenario_dist[s] = scenario_dist.get(s, 0) + 1

    # Monthly trend
    monthly = {}

    cleared_values = (
    'CL ISSUED DIRECTLY',
    'CL ISSUED AFTER TPC',
    'CL ISSUED AFTER CG',
    'CL ISSUED AFTER TPC/CG',
    'RESOLVED BY FIFI',
    'CL ISSUED AFTER FIFI/CG'
)

    for r in rows:
        dt = r['_assign_dt']

        if not dt and recv_col:
            dt = parse_dt(r.get(recv_col, ''))

        if not dt:
            continue

        key = dt.strftime('%b %Y')

        if key not in monthly:
            monthly[key] = {
            'total': 0,
            'cleared': 0,
            'hold': 0,
            'closed': 0,
            'ts': dt.strftime('%Y-%m')
        }

        monthly[key]['total'] += 1

        psu = psu_remarks(r)

    # ── CLEARED ─────────────────────────
        if psu in cleared_values:
            monthly[key]['cleared'] += 1

    # ── HOLD ────────────────────────────
        elif (
            str(psu).strip().lower() in ['', 'nan', 'none']
            and (
                str(hold1(r)).strip().lower() not in ['', 'nan', 'none']
                or
                str(hold2(r)).strip().lower() not in ['', 'nan', 'none']
            )
            ):
                monthly[key]['hold'] += 1

    # ── CLOSED ──────────────────────────
        elif ia(r) in ('CLOSED', 'CANCEL'):
            monthly[key]['closed'] += 1


    monthly_sorted = sorted(
    monthly.values(),
    key=lambda x: x['ts']
)
    
# ── FINAL STATUS ──────────────────────────────────────────
    def get_final_status(r):
        psu = psu_remarks(r).strip().upper()
        ia_status = ia(r).strip().upper()

        cleared_values = {
        'CL ISSUED DIRECTLY',
        'CL ISSUED AFTER TPC',
        'CL ISSUED AFTER CG',
        'CL ISSUED AFTER TPC/CG',
        'RESOLVED BY FIFI',
        'CL ISSUED AFTER FIFI/CG'
    }

    # CLOSED
        if ia_status in ('CLOSED', 'CANCEL'):
            return 'CLOSED'

    # HIT
        if ia_status == 'DUPLICATE':
            return 'DUPLICATE'

    # CLEARED
        if psu in cleared_values:
            return 'CLEARED'

    # HOLD
        if not psu and (hold1(r) or hold2(r)):
            return 'HOLD'

        return 'UNKNOWN'


# ── STORE FINAL STATUS INSIDE ROW ─────────────────────────
    for r in rows:
        r['FINAL_STATUS'] = get_final_status(r)


# ── STATUS DISTRIBUTION ───────────────────────────────────
    status_dist = {
    'CLEARED': 0,
    'HOLD': 0,
    'CLOSED': 0,
    'DUPLICATE': 0,
    'UNKNOWN': 0
}

    for r in rows:
        v = r['FINAL_STATUS']
        status_dist[v] += 1


# ── FINAL DATASETS USING FINAL_STATUS ─────────────────────
    cleared = [r for r in rows if r['FINAL_STATUS'] == 'CLEARED']
    hold_rows = [r for r in rows if r['FINAL_STATUS'] == 'HOLD']
    closed = [r for r in rows if r['FINAL_STATUS'] == 'CLOSED']
    hit = [r for r in rows if r['FINAL_STATUS'] == 'DUPLICATE']  
 

    # ── Clean rows (strip internal _ keys) ────────────────────────────────────
    def clean(lst):
        return [{k: v for k, v in r.items() if not k.startswith('_')} for r in lst]

    # ── FIFI Analysis ─────────────────────────────────────────────────────────
    fifi_rows = [r for r in rows if 'RESOLVED BY FIFI' in psu_val(r) or 'ARRANGED BY FIFI' in psu_val(r)]
    
    fifi_hold1_dist = {}
    fifi_monthly    = {}
    fifi_tat_bkts   = {'<=30 min':0,'31-60 min':0,'>60 min':0}
    fifi_city_dist  = {}
    fifi_type_dist  = {'Resolved by FIFI':0,'Arranged by FIFI':0}
    fifi_emp_dist   = {}

    for r in fifi_rows:
        # Hold1 distribution
        h1 = str(r.get(hold1_col,'') or '').strip() or 'Not Specified'
        fifi_hold1_dist[h1] = fifi_hold1_dist.get(h1,0) + 1

        # Monthly
        dt = r['_assign_dt']
        if dt:
            mk = dt.strftime('%Y-%m')
            if mk not in fifi_monthly:
                fifi_monthly[mk] = {'ts':mk,'total':0,'resolved':0,'arranged':0}
            fifi_monthly[mk]['total'] += 1
            pv = psu_val(r)
            if 'RESOLVED BY FIFI' in pv: fifi_monthly[mk]['resolved'] += 1
            if 'ARRANGED BY FIFI' in pv: fifi_monthly[mk]['arranged'] += 1

        # TAT buckets
        t = r['_emp_tat']
        if t is not None:
            if   t <= 30: fifi_tat_bkts['<=30 min']  += 1
            elif t <= 60: fifi_tat_bkts['31-60 min'] += 1
            else:         fifi_tat_bkts['>60 min']   += 1

        # City
        if tpc_col:
            city = str(r.get(tpc_col,'') or '').strip() or 'Unknown'
            fifi_city_dist[city] = fifi_city_dist.get(city,0) + 1

        # Type
        pv = psu_val(r)
        if 'RESOLVED BY FIFI' in pv: fifi_type_dist['Resolved by FIFI'] += 1
        if 'ARRANGED BY FIFI' in pv: fifi_type_dist['Arranged by FIFI'] += 1

        # Employee
        if emp_col:
            emp = str(r.get(emp_col,'') or '').strip() or 'Unknown'
            fifi_emp_dist[emp] = fifi_emp_dist.get(emp,0) + 1

    fifi_monthly_sorted = sorted(fifi_monthly.values(), key=lambda x: x['ts'])
    fifi_avg_tat = round(float(np.mean([r['_emp_tat'] for r in fifi_rows if r['_emp_tat'] is not None])),1) if fifi_rows else 0
    
    result = {
        # ── Column names used by the frontend directly ────────────────────
        'columns':      cols + ['EMPLOYEE_TAT', 'HOLD_TAT', 'TAT_SCENARIO'],
        'ia_col':       ia_col,
        "status_col":  "FINAL_STATUS",
        'tat_col':      tat_col,
        'psu_col':      psu_col,
        'tpc_col':      tpc_col,
        'date_col':     date_col,
        'emp_col':      emp_col,
        'hold1_col':    hold1_col,
        'hold1t_col':   hold1t_col,
        'hold2_col':    hold2_col,
        'hold2t_col':   hold2t_col,
        'psu_time_col': psu_time_col,
        'btype_col':    btype_col,
        'type_col':     type_col,
        'curr_col':     curr_col,
        'caseid_col':   caseid_col,

        # ── Summary counts ────────────────────────────────────────────────
        'counts': {
            'total':            int(len(rows)),
            'cleared':          int(len(cleared)),
            'hold':             int(len(hold_rows)),
            'hold_flod':        int(len(hold_flod)),
            'hold_slod':        int(len(hold_slod)),
            'closed':           int(len(closed)),
            'hit':              int(len(hit)),
            'duplicate':        int(len(duplicate)),
            'cl_issued':        int(len(cl_direct)),
            'fifi':             int(len(fifi)),
            'cl_cg':            int(len(cl_cg)),
            'cl_tpc':           int(len(cl_tpc)),
            'cl_tpc_cg':        int(len(cl_tpc_cg)),
            'tat30':            int(len(tat30)),
            'tat60':            int(len(tat60)),
            'tat60p':           int(len(tat60p)),
        },

        # ── Full row datasets per filter ──────────────────────────────────
        'datasets': {
            'status_dist': status_dist,
            'total':     clean(rows),
            'cleared':   clean(cleared),
            'hold':      clean(hold_rows),
            'hold_flod': clean(hold_flod),
            'hold_slod': clean(hold_slod),
            'closed':    clean(closed),
            'hit':       clean(hit),
            'duplicate': clean(duplicate),
            'cl_issued': clean(cl_direct),
            'fifi':      clean(fifi),
            'cl_cg':     clean(cl_cg),
            'cl_tpc':    clean(cl_tpc),
            'cl_tpc_cg': clean(cl_tpc_cg),
            'tat30':     clean(tat30),
            'tat60':     clean(tat60),
            'tat60p':    clean(tat60p),
        },

        # ── Analytics ─────────────────────────────────────────────────────
        'analytics': {
            'ia_dist':            ia_dist,
            'psu_dist':           dict(sorted(psu_dist.items(),         key=lambda x: -x[1])[:20]),
            'psu_cleared_dist':   dict(sorted(psu_cleared_dist.items(), key=lambda x: -x[1])[:20]),
            'hold1_dist':         dict(sorted(hold1_dist.items(),       key=lambda x: -x[1])[:20]),
            'hold2_dist':         dict(sorted(hold2_dist.items(),       key=lambda x: -x[1])[:20]),
            'tpc_dist':           dict(sorted(tpc_dist.items(),         key=lambda x: -x[1])[:25]),
            # 'btype_dist':         btype_dist,
            # 'type_dist':          type_dist,
            # 'curr_dist':          curr_dist,
            'hour_dist':          hour_dist,
            'tat_buckets':        tat_bkts,
            'emp_tat_buckets':    emp_tat_bkts,
            'hold_tat_buckets':   hold_tat_bkts,
            'avg_emp_tat':        avg_emp_tat,
            'avg_hold_tat':       avg_hold_tat,
            'emp_tat_summary':    emp_tat_summary,
            'scenario_dist':      scenario_dist,
            'monthly':            monthly_sorted,
            'psu_bucket_counts':  psu_bucket_counts,
            'tpc_hold_dist':      tpc_hold_dist,   # ← add this line
            'fifi_analytics': {
                'total'         : int(len(fifi_rows)),
                'type_dist'     : fifi_type_dist,
                'hold1_dist'    : dict(sorted(fifi_hold1_dist.items(), key=lambda x:-x[1])),
                'monthly'       : fifi_monthly_sorted,
                'tat_buckets'   : fifi_tat_bkts,
                'city_dist'     : dict(sorted(fifi_city_dist.items(),  key=lambda x:-x[1])[:10]),
                'emp_dist'      : dict(sorted(fifi_emp_dist.items(),   key=lambda x:-x[1])[:15]),
                'avg_tat'       : fifi_avg_tat,
            },
        }
    }

    return jsonify(json_safe(result))


@app.route('/api/health')
def health():
    return jsonify({'status': 'ok'})



# ── Database Integration Endpoints ──────────────────────────────────────────


@app.route('/api/db/sync', methods=['POST'])
def sync_db():
    db = SessionLocal()
    try:
        data = request.json
        if not data or 'rows' not in data:
            return jsonify({'error': 'No rows provided'}), 400

        rows = data['rows']
        s_nos = [str(r.get('S.NO', '')).strip() for r in rows]
        psu_refs = [r.get('UBL TRADE OPERATIONS REFERENCE NO', '').strip() or None for r in rows]

        # existing s_nos (primary duplicate check now)
        existing_s_nos = set(
            x[0] for x in db.query(CaseRecord.s_no)
                .filter(CaseRecord.s_no.in_([s for s in s_nos if s])).all()
        ) if s_nos else set()

        valid_refs = [p for p in psu_refs if p]
        existing_refs = set(
            x[0] for x in db.query(CaseRecord.trade_operations_ref_no)
                .filter(CaseRecord.trade_operations_ref_no.in_(valid_refs)).all()
        ) if valid_refs else set()

        records = []
        inserted = 0
        duplicates = []  # list of {s_no, reason}

        for r, psu_ref, s_no in zip(rows, psu_refs, s_nos):
            if s_no and s_no in existing_s_nos:
                duplicates.append(s_no)
                continue  # SKIP — don't insert, avoids IntegrityError

            record = CaseRecord(
                s_no=s_no,
                case_receipt_date=parse_dt(r.get('CASE RECEIPT DATE', '')),
                case_assign_date_and_time=parse_dt(r.get('CASE ASSIGN DATE AND TIME', '')),
                case_assigned_to=r.get('CASE ASSIGNED TO', ''),
                authorized_by=r.get('AUTHORIZED BY', ''),
                business_type=r.get('Business Type', ''),
                tpc=r.get('TPC', ''),
                case_type=r.get('TYPE', ''),
                customer_name_address=r.get('UBL CUSTOMER NAME & ADDRESS', ''),
                system_case_id=r.get('SYSTEM CASE ID', ''),
                trade_operations_ref_no=psu_ref,
                same_day_duplication=r.get('SAME DAY DUPLICATION', ''),
                currency=r.get('CURR', ''),
                document_transaction_amount=float(r.get('DOCUMENT/ TRANSACTION AMOUNT', 0)) if str(r.get('DOCUMENT/ TRANSACTION AMOUNT', '')).replace('.', '', 1).isdigit() else None,
                initial_assessment=("DUPLICATE" if psu_ref and psu_ref in existing_refs else r.get('INITIAL ASSESSMENT (HIT / CLEARED)', '')),
                hit_details=r.get('HIT DETAILS', ''),
                first_hold_reason=r.get('1ST HOLD REASON', ''),
                first_hold_time=parse_dt(r.get('1ST HOLD TIME', '')),
                first_hold_response_time=parse_dt(r.get('1ST HOLD RESPONSE TIME', '')),
                second_hold_reason=r.get('2ND HOLD REASON', ''),
                second_hold_time=parse_dt(r.get('2ND HOLD TIME', '')),
                second_hold_response_time=parse_dt(r.get('2ND HOLD RESPONSE TIME', '')),
                psu_remarks=r.get('PSU REMARKS', ''),
                psu_remarks_time=parse_dt(r.get('PSU REMARKS TIME', '')),
                tat=str(r.get('TAT', ''))
            )
            records.append(record)
            inserted += 1

        if records:
            db.bulk_save_objects(records)
            db.commit()

        return jsonify({
            "success": True,
            "message": "Sync completed",
            "inserted": inserted,
            "duplicates": duplicates  # [{'s_no': '...', 'reason': '...'}]
        })

    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        db.close()

@app.route('/api/db/cases', methods=['GET'])
def get_cases():
    try:
        db = SessionLocal()
        records = db.query(CaseRecord).all()
        result = []
        for r in records:
            result.append({
                'S.NO': r.s_no,
                'CASE RECEIPT DATE': r.case_receipt_date.strftime('%Y-%m-%d %H:%M:%S') if r.case_receipt_date else None,
                'CASE ASSIGN DATE AND TIME': r.case_assign_date_and_time.strftime('%Y-%m-%d %H:%M:%S') if r.case_assign_date_and_time else None,
                'CASE ASSIGNED TO': r.case_assigned_to,
                'Business Type': r.business_type,
                'TPC': r.tpc,
                'TYPE': r.case_type,
                'SYSTEM CASE ID': r.system_case_id,
                'INITIAL ASSESSMENT (HIT / CLEARED)': r.initial_assessment,
                'PSU REMARKS': r.psu_remarks,
                'TAT': r.tat
            })
        db.close()
        return jsonify({'data': result})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    os.makedirs('static', exist_ok=True)
    print('\n✅  UBL Dashboard → http://localhost:5000\n')
    app.run(debug=True, port=5000)
