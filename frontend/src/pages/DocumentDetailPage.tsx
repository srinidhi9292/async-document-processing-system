import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Download, RefreshCw, FileText, Calendar, HardDrive,
  Loader2, CheckCircle, AlertTriangle, Tag
} from 'lucide-react';
import type { Document, ProgressEvent } from '../types';
import { getDocument, retryJob, getExportJsonUrl, getExportCsvUrl } from '../services/documentService';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';
import { ReviewForm } from '../components/ReviewForm';
import { getWsUrl } from '../lib/api';
import toast from 'react-hot-toast';

const formatBytes = (b: number) => {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
};

const formatDate = (s: string) => new Date(s).toLocaleString();

const DocumentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const fetchDoc = async () => {
    if (!id) return;
    try {
      const data = await getDocument(id);
      setDoc(data);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoc();
  }, [id]);

  // Connect WebSocket for live progress on active job
  useEffect(() => {
    if (!doc) return;
    const latestJob = [...(doc.jobs || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];

    if (!latestJob) return;
    if (latestJob.status !== 'QUEUED' && latestJob.status !== 'PROCESSING') return;

    const ws = new WebSocket(getWsUrl(latestJob.id));
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const evt: ProgressEvent = JSON.parse(ev.data);
        setDoc((prev) => {
          if (!prev) return null;
          const updatedJobs = prev.jobs.map((j) =>
            j.id === latestJob.id
              ? { ...j, status: evt.status, current_stage: evt.current_stage, progress_percentage: evt.progress_percentage }
              : j
          );
          return { ...prev, jobs: updatedJobs };
        });
        // Refresh full doc when completed
        if (evt.status === 'COMPLETED' || evt.status === 'FAILED') {
          setTimeout(fetchDoc, 1000);
        }
      } catch { /* ignore */ }
    };

    ws.onerror = () => ws.close();
    return () => ws.close();
  }, [doc?.id, doc?.jobs?.length]);

  const handleRetry = async () => {
    const latestJob = [...(doc?.jobs || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    if (!latestJob) return;

    setRetrying(true);
    try {
      await retryJob(latestJob.id);
      toast.success('Job queued for retry');
      setTimeout(fetchDoc, 800);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">
          <Loader2 size={40} className="spin" />
          <p>Loading document…</p>
        </div>
      </div>
    );
  }

  if (!doc) return null;

  const latestJob = [...(doc.jobs || [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )[0];

  const keywords = doc.keywords
    ? (() => {
        try {
          const p = JSON.parse(doc.keywords);
          return Array.isArray(p) ? p : [doc.keywords];
        } catch {
          return doc.keywords.split(',').map((k) => k.trim()).filter(Boolean);
        }
      })()
    : [];

  return (
    <div className="page-container">
      {/* ── Header ── */}
      <div className="page-header">
        <button className="btn btn-ghost" onClick={() => navigate('/dashboard')} id="back-to-dashboard">
          <ArrowLeft size={18} /> Dashboard
        </button>
        <div className="page-header-left" style={{ flex: 1, margin: '0 1rem' }}>
          <FileText size={26} className="page-header-icon" />
          <div>
            <h1 className="page-title" style={{ wordBreak: 'break-all' }}>{doc.original_filename}</h1>
            <p className="page-subtitle">Document ID: {doc.id}</p>
          </div>
        </div>
        <div className="page-header-actions">
          {latestJob?.status === 'FAILED' && (
            <button className="btn btn-warning" onClick={handleRetry} disabled={retrying} id="detail-retry-btn">
              {retrying ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              Retry
            </button>
          )}
          {doc.is_finalized && (
            <>
              <a
                href={getExportJsonUrl(doc.id)}
                download
                className="btn btn-secondary"
                id="export-json-btn"
              >
                <Download size={16} /> Export JSON
              </a>
              <a
                href={getExportCsvUrl(doc.id)}
                download
                className="btn btn-secondary"
                id="export-csv-btn"
              >
                <Download size={16} /> Export CSV
              </a>
            </>
          )}
        </div>
      </div>

      <div className="detail-grid">
        {/* ── Left Column ── */}
        <div className="detail-left">
          {/* Meta card */}
          <div className="detail-card">
            <h3 className="detail-card-title">File Information</h3>
            <dl className="meta-list">
              <div className="meta-row">
                <dt><FileText size={14} /> Type</dt>
                <dd>{doc.file_type}</dd>
              </div>
              <div className="meta-row">
                <dt><HardDrive size={14} /> Size</dt>
                <dd>{formatBytes(doc.file_size)}</dd>
              </div>
              <div className="meta-row">
                <dt><Calendar size={14} /> Uploaded</dt>
                <dd>{formatDate(doc.upload_timestamp)}</dd>
              </div>
              <div className="meta-row">
                <dt>Status</dt>
                <dd>
                  {latestJob ? <StatusBadge status={latestJob.status} /> : <StatusBadge status="QUEUED" />}
                </dd>
              </div>
              <div className="meta-row">
                <dt>Finalized</dt>
                <dd>
                  {doc.is_finalized
                    ? <span className="text-success"><CheckCircle size={14} /> Yes</span>
                    : <span className="text-muted">No</span>}
                </dd>
              </div>
            </dl>
          </div>

          {/* Progress card */}
          {latestJob && (
            <div className="detail-card">
              <h3 className="detail-card-title">Processing Status</h3>
              <ProgressBar
                percentage={latestJob.progress_percentage}
                stage={latestJob.current_stage}
                status={latestJob.status}
              />
              {latestJob.error_message && (
                <div className="error-banner">
                  <AlertTriangle size={16} />
                  <span>{latestJob.error_message}</span>
                </div>
              )}
              <div className="job-meta">
                <span>Job ID: <code>{latestJob.id}</code></span>
                <span>Started: {formatDate(latestJob.created_at)}</span>
                <span>Updated: {formatDate(latestJob.updated_at)}</span>
              </div>
            </div>
          )}

          {/* Parsed text */}
          {doc.parsed_text && (
            <div className="detail-card">
              <h3 className="detail-card-title">Parsed Text</h3>
              <pre className="parsed-text">{doc.parsed_text.slice(0, 1500)}{doc.parsed_text.length > 1500 ? '…' : ''}</pre>
            </div>
          )}

          {/* Keywords */}
          {keywords.length > 0 && (
            <div className="detail-card">
              <h3 className="detail-card-title"><Tag size={14} /> Keywords</h3>
              <div className="keyword-chips">
                {keywords.map((kw: string, i: number) => (
                  <span key={i} className="keyword-chip">{kw}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Right Column: Review Form ── */}
        <div className="detail-right">
          <div className="detail-card">
            <h3 className="detail-card-title">Review & Edit Extracted Fields</h3>
            {doc.extracted_status === 'pending' ? (
              <div className="not-ready-banner">
                <Loader2 size={16} className="spin" />
                Document is still being processed. Review will be available once complete.
              </div>
            ) : (
              <ReviewForm document={doc} onUpdate={(updated) => setDoc(updated)} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentDetailPage;
