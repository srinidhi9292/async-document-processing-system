import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, RefreshCw, FileText, Loader2 } from 'lucide-react';
import type { DocumentListItem, Job, ProgressEvent } from '../types';
import { StatusBadge } from './StatusBadge';
import { ProgressBar } from './ProgressBar';
import { retryJob } from '../services/documentService';
import { getWsUrl } from '../lib/api';
import toast from 'react-hot-toast';

interface JobTableProps {
  documents: DocumentListItem[];
  onRefresh: () => void;
}

const formatBytes = (b: number) => {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
};

const formatDate = (s: string) => {
  const d = new Date(s);
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

function getLatestJob(doc: DocumentListItem): Job | null {
  if (!doc.jobs || doc.jobs.length === 0) return null;
  return [...doc.jobs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
}

// ── Per-row live progress hook ────────────────────────────────────────────

function useJobProgress(job: Job | null): Job | null {
  const [liveJob, setLiveJob] = useState<Job | null>(job);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setLiveJob(job);
  }, [job]);

  useEffect(() => {
    if (!job) return;
    if (job.status !== 'QUEUED' && job.status !== 'PROCESSING') return;

    const ws = new WebSocket(getWsUrl(job.id));
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const evt: ProgressEvent = JSON.parse(ev.data);
        setLiveJob((prev) => prev
          ? { ...prev, status: evt.status, current_stage: evt.current_stage, progress_percentage: evt.progress_percentage }
          : null
        );
      } catch { /* ignore */ }
    };

    ws.onerror = () => ws.close();
    return () => ws.close();
  }, [job?.id]);

  return liveJob;
}

// ── Table Row ─────────────────────────────────────────────────────────────

const TableRow: React.FC<{ doc: DocumentListItem; onRefresh: () => void }> = ({ doc, onRefresh }) => {
  const navigate = useNavigate();
  const rawJob = getLatestJob(doc);
  const liveJob = useJobProgress(rawJob);
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    if (!liveJob) return;
    setRetrying(true);
    try {
      await retryJob(liveJob.id);
      toast.success('Job queued for retry');
      setTimeout(onRefresh, 500);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRetrying(false);
    }
  };

  const effectiveJob = liveJob || rawJob;

  return (
    <tr className="table-row" onClick={() => navigate(`/documents/${doc.id}`)} style={{ cursor: 'pointer' }}>
      <td className="td">
        <div className="file-cell">
          <FileText size={16} className="file-cell-icon" />
          <span className="file-cell-name">{doc.original_filename}</span>
        </div>
      </td>
      <td className="td">{doc.file_type}</td>
      <td className="td">{formatBytes(doc.file_size)}</td>
      <td className="td">{formatDate(doc.upload_timestamp)}</td>
      <td className="td">
        {effectiveJob ? <StatusBadge status={effectiveJob.status} /> : <StatusBadge status="QUEUED" />}
      </td>
      <td className="td progress-td" onClick={(e) => e.stopPropagation()}>
        {effectiveJob ? (
          <ProgressBar
            percentage={effectiveJob.progress_percentage}
            stage={effectiveJob.current_stage}
            status={effectiveJob.status}
          />
        ) : '—'}
      </td>
      <td className="td actions-td" onClick={(e) => e.stopPropagation()}>
        <button
          className="icon-btn icon-btn-primary"
          onClick={() => navigate(`/documents/${doc.id}`)}
          title="View Details"
          id={`view-doc-${doc.id}`}
        >
          <Eye size={16} />
        </button>
        {effectiveJob?.status === 'FAILED' && (
          <button
            className="icon-btn icon-btn-warning"
            onClick={handleRetry}
            disabled={retrying}
            title="Retry Job"
            id={`retry-job-${effectiveJob.id}`}
          >
            {retrying ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
          </button>
        )}
      </td>
    </tr>
  );
};

// ── Main Table ────────────────────────────────────────────────────────────

export const JobTable: React.FC<JobTableProps> = ({ documents, onRefresh }) => {
  if (!documents.length) {
    return (
      <div className="empty-state">
        <FileText size={48} className="empty-icon" />
        <p>No documents found</p>
        <span>Upload files or adjust filters to see results here</span>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            <th>Filename</th>
            <th>Type</th>
            <th>Size</th>
            <th>Uploaded</th>
            <th>Status</th>
            <th>Progress</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => (
            <TableRow key={doc.id} doc={doc} onRefresh={onRefresh} />
          ))}
        </tbody>
      </table>
    </div>
  );
};
