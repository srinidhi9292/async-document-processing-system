import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Zap, Shield, Clock } from 'lucide-react';
import { FileUploader } from '../components/FileUploader';
import type { UploadResponse } from '../types';
import toast from 'react-hot-toast';

const UploadPage: React.FC = () => {
  const navigate = useNavigate();

  const handleSuccess = (result: UploadResponse) => {
    const count = result.uploaded.length;
    toast.success(`${count} file${count > 1 ? 's' : ''} uploaded and queued for processing!`);
    setTimeout(() => navigate('/dashboard'), 1500);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <button className="btn btn-ghost" onClick={() => navigate('/dashboard')} id="back-btn">
          <ArrowLeft size={18} /> Dashboard
        </button>
        <div>
          <h1 className="page-title">Upload Documents</h1>
          <p className="page-subtitle">Upload files to trigger async processing workflows</p>
        </div>
      </div>

      <div className="upload-layout">
        <div className="upload-main">
          <FileUploader onSuccess={handleSuccess} />
        </div>

        <div className="upload-sidebar">
          <div className="info-card">
            <h3 className="info-card-title">How It Works</h3>
            <ol className="info-steps">
              <li>
                <span className="step-num">1</span>
                <div>
                  <strong>Upload</strong>
                  <p>Select one or more files to upload. Supported formats: PDF, DOCX, TXT, CSV, JSON, MD</p>
                </div>
              </li>
              <li>
                <span className="step-num">2</span>
                <div>
                  <strong>Background Processing</strong>
                  <p>Files are queued in Celery workers for async multi-stage processing via Redis</p>
                </div>
              </li>
              <li>
                <span className="step-num">3</span>
                <div>
                  <strong>Live Progress</strong>
                  <p>Track real-time processing stages via WebSocket updates on the dashboard</p>
                </div>
              </li>
              <li>
                <span className="step-num">4</span>
                <div>
                  <strong>Review & Export</strong>
                  <p>Review extracted fields, make edits, finalize, and export as JSON or CSV</p>
                </div>
              </li>
            </ol>
          </div>

          <div className="feature-pills">
            <div className="feature-pill">
              <Zap size={14} /> Async Celery Workers
            </div>
            <div className="feature-pill">
              <Shield size={14} /> Redis Pub/Sub
            </div>
            <div className="feature-pill">
              <Clock size={14} /> Real-time WebSocket
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadPage;
