import React, { useRef, useState } from 'react';
import logoImg from '../assets/UBL.png';

export default function UploadPage({ onUploadSuccess }) {
  const fileInputRef = useRef(null);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFileSelect = (file) => {
    if (!file) return;
    setIsProcessing(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    fetch('http://localhost:5000/api/upload', {
      method: 'POST',
      body: formData,
    })
      .then((res) => res.json())
      .then((data) => {
        setIsProcessing(false);
        if (data.error) {
          setError(data.error);
        } else {
          onUploadSuccess(data, file.name);
        }
      })
      .catch((err) => {
        setIsProcessing(false);
        setError('Failed to upload file.');
        console.error(err);
      });
  };

  const onChange = (e) => {
    handleFileSelect(e.target.files[0]);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDragLeave = () => {
    setIsDragOver(false);
  };

  return (
    <div id="page-upload">
      <div>
        <div className="up-brand">
          <div className="up-logo">
            <img src={logoImg} alt="" className="imgs" />
          </div>
          <div className="up-name">United Bank Limited</div>
          <div className="up-sub">PSU Operations Intelligence</div>
        </div>
        <div className="up-card">
          <div className="up-card-title">Upload Case File</div>
          <div className="up-card-sub">Import your psu operations data to begin</div>
          <div
            className={`up-drop ${isDragOver ? 'drag' : ''}`}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => fileInputRef.current.click()}
          >
            <div className="up-drop-icon">📊</div>
            <div className="up-drop-txt">Drag &amp; drop your file here</div>
            <div className="up-drop-fmt">Supports .xlsx · .xls · .csv</div>
          </div>
          <button
            className="btn-upload"
            onClick={() => fileInputRef.current.click()}
            disabled={isProcessing}
          >
            Choose File to Upload
          </button>
          <input
            type="file"
            ref={fileInputRef}
            accept=".xlsx,.xls,.csv"
            style={{ display: 'none' }}
            onChange={onChange}
          />
          {error && <div className="up-err" style={{ display: 'block' }}>{error}</div>}
          {isProcessing && <div className="up-spin" style={{ display: 'block' }}>⏳ Processing your file…</div>}
        </div>
      </div>
    </div>
  );
}
