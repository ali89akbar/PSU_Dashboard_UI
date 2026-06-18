import React from 'react';
import { useData } from '../context/DataContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import UploadPage from '../pages/UploadPage';
import HomePage from '../pages/HomePage';
import AnalyticsPage from '../pages/AnalyticsPage';
import ClearedPage from '../pages/ClearedPage';
import DeptHoldPage from '../pages/DeptHoldPage';
import TATPage from '../pages/TATPage';
import WorkflowPage from '../pages/WorkflowPage';
import TPCPage from '../pages/TPCPage';
import FIFIPage from '../pages/FIFIPage';
import { toast, ToastContainer } from 'react-toastify';

const PAGE_MAP = {
  home:      HomePage,
  analytics: AnalyticsPage,
  cleared:   ClearedPage,
  dept:      DeptHoldPage,
  tatpage:   TATPage,
  workflow:  WorkflowPage,
  tpc:       TPCPage,
  fifi:      FIFIPage,
};

export default function Layout() {
  const { apiData, setApiData, setFileName, activePage } = useData();



    // Sync to MySQL database in background
const handleUploadSuccess = (uploadData, name) => {
  setApiData(uploadData);
  setFileName(name);

  if (!uploadData?.datasets?.total) return;

  fetch('http://localhost:5000/api/db/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows: uploadData.datasets.total }),
  })
    .then(async (res) => {
      const data = await res.json().catch(() => null);

      // ❌ FIRST: check error
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Sync failed');
      }

      // ✅ SUCCESS MESSAGE
      let msg = `Sync Completed\nInserted: ${data.inserted || 0}`;

      // ⚠️ DUPLICATES
      if (data.duplicates?.length > 0) {
        msg += `\nSkipped: ${data.duplicates.length} duplicates\n\nS.NO:\n` +
          data.duplicates.join(', ');
        console.log("duplicates:", data.duplicates);

        toast.warn(msg);
      } else {
        toast.success(msg);
      }

      console.log('DB Sync:', data);
    })
    .catch((err) => {
      toast.error(err?.message || "Something went wrong");
      console.error('DB Sync Error:', err);
    });
};

  // If no data loaded, show upload page
  if (!apiData) {
    return <UploadPage onUploadSuccess={handleUploadSuccess} />;
  }

  // Render active page component
  const ActivePage = PAGE_MAP[activePage] || HomePage;

  return (
    <div id="app-shell" style={{ display: 'block' }}>
      <ToastContainer />
      <Sidebar />
      <Topbar />
      <div className="main-content">
        <ActivePage />
      </div>
    </div>
  );
}
