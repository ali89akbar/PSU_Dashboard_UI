import React from 'react';
import './index.css';
import { DataProvider } from './context/DataContext';
import Layout from './components/Layout';

function App() {
  return (
    <DataProvider>
      <Layout />
    </DataProvider>
  );
}

export default App;
