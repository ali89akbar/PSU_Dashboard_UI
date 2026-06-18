export const getPSU = (r) => String(r['PSU REMARKS'] || '').trim().toUpperCase();
export const getHold1 = (r) => String(r['1ST HOLD REASON'] || '').trim().toUpperCase();
export const getHold2 = (r) => String(r['2ND HOLD REASON'] || '').trim().toUpperCase();
export const getAssess = (r) => String(r['INITIAL ASSESSMENT (HIT / CLEARED)'] || '').trim().toUpperCase();

export const isDirectCase = (r) => getPSU(r) === 'CL ISSUED DIRECTLY';

export const isPureWaitingCase = (r) => {
  const psu = getPSU(r);
  const h1 = getHold1(r);
  const h2 = getHold2(r);
  const assess = getAssess(r);
  const isCancelledOrDup = assess.includes('CANCEL') || assess.includes('DUPLICATE');
  return psu === ''
      && (h1 === '' || h1 === 'VT AWAITED' || h1 === 'FMV THROUGH GD') 
      && h2 === ''
      && !isCancelledOrDup;
};

export const isNonDisc = (r) => isDirectCase(r) || isPureWaitingCase(r);

export const isDisc = (r) => !isNonDisc(r);

export const isFifiCase = (r) => getPSU(r).includes('RESOLVED BY FIFI') || getPSU(r).includes('ARRANGED BY FIFI');
export const isAfterFifiCG = (r) => getPSU(r) === 'CL ISSUED AFTER FIFI/CG';
export const isAfterTPC = (r) => getPSU(r) === 'CL ISSUED AFTER TPC';
export const isAfterTPC_CG = (r) => getPSU(r) === 'CL ISSUED AFTER TPC/CG';
export const isAfterCGDisc = (r) => getPSU(r) === 'CL ISSUED AFTER CG';

export const isComplianceHold = (r) => getPSU(r) === '' && getHold2(r).includes('COMPLIANCE APPROVAL');

export const isTPCHold = (r) => {
  const hold1 = getHold1(r);
  return getPSU(r) === ''
      && hold1 !== ''
      && hold1 !== 'VT AWAITED' 
      && !getHold2(r).includes('COMPLIANCE APPROVAL');
};

export const isCancelledOrDupCase = (r) => {
  const assess = getAssess(r);
  return (assess.includes('CANCEL') || assess.includes('DUPLICATE'))
      && getPSU(r) === ''
      && getHold1(r) === ''
      && getHold2(r) === '';
};

export const mapCity = (rawCity) => {
  const city = String(rawCity || '').trim();
  const map = {
    'LHR': 'Lahore',
    'KHI': 'Karachi',
    'ISB': 'Islamabad',
    'RWP': 'Rawalpindi',
    'FSD': 'Faisalabad',
    'fsd': 'Faisalabad',
    'MTN': 'Multan',
    'CPU': 'Karachi-Import',
    'CPU-KHI': 'Karachi-Import'
  };
  return map[city] || city;
};
