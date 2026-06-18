import React, { createContext, useContext, useState, useCallback } from 'react';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [apiData, setApiData] = useState(null);
  const [fileName, setFileName] = useState('No file');
  const [activePage, setActivePage] = useState('home');

  // Date / City filters
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo,   setFilterTo]   = useState('');
  const [filterCity, setFilterCity] = useState('');

  // Derive filtered datasets from apiData + filters
  const getFilteredDatasets = useCallback(() => {
    if (!apiData) return null;
    const { datasets, date_col } = apiData;
    if (!filterFrom && !filterTo && !filterCity) return datasets;

    const from = filterFrom ? new Date(filterFrom) : null;
    const to   = filterTo   ? new Date(filterTo + 'T23:59:59') : null;

    const filterRow = (row) => {
      if (date_col && (from || to)) {
        const raw = row[date_col];
        if (raw) {
          const d = new Date(raw);
          if (from && d < from) return false;
          if (to   && d > to)   return false;
        }
      }
      if (filterCity && apiData.tpc_col) {
        const rawCity = row[apiData.tpc_col];
        const city = String(rawCity || '').trim();
        const map = {
          'LHR': 'Lahore', 'KHI': 'Karachi', 'ISB': 'Islamabad', 'RWP': 'Rawalpindi',
          'FSD': 'Faisalabad', 'fsd': 'Faisalabad', 'MTN': 'Multan',
          'CPU': 'Karachi-Import', 'CPU-KHI': 'Karachi-Import', 'SKT': 'Sialkot', 'PSH':'Peshawar'
        };
        const mappedCity = map[city] || city;
        if (mappedCity !== filterCity) return false;
      }
      return true;
    };

    const filtered = {};
    Object.keys(datasets).forEach(key => {
      if (Array.isArray(datasets[key])) {
        filtered[key] = datasets[key].filter(filterRow);
      } else {
        filtered[key] = datasets[key];
      }
    });
    return filtered;
  }, [apiData, filterFrom, filterTo, filterCity]);

  const resetApp = useCallback(() => {
    setApiData(null);
    setFileName('No file');
    setActivePage('home');
    setFilterFrom('');
    setFilterTo('');
    setFilterCity('');
  }, []);

  return (
    <DataContext.Provider value={{
      apiData, setApiData,
      fileName, setFileName,
      activePage, setActivePage,
      filterFrom, setFilterFrom,
      filterTo,   setFilterTo,
      filterCity, setFilterCity,
      getFilteredDatasets,
      resetApp,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}
