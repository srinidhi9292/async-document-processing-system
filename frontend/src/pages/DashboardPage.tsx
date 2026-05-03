import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, RefreshCw, LayoutDashboard, Loader2 } from 'lucide-react';
import { getDocuments } from '../services/documentService';
import type { PaginatedDocuments, DocumentsQueryParams } from '../types';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { JobTable } from '../components/JobTable';
import toast from 'react-hot-toast';

const POLL_INTERVAL = 8000; // refresh every 8s as fallback

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<PaginatedDocuments | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('upload_timestamp');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params: DocumentsQueryParams = {
          page,
          page_size: 20,
          sort_by: sortBy,
          sort_order: sortOrder,
        };
        if (search) params.search = search;
        if (status) params.status = status;
        const result = await getDocuments(params);
        setData(result);
      } catch (err: any) {
        if (!silent) toast.error(err.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [page, search, status, sortBy, sortOrder]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Background polling fallback
  useEffect(() => {
    pollRef.current = setInterval(() => fetchData(true), POLL_INTERVAL);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchData]);

  const stats = data
    ? {
        total: data.total,
        processing: data.items.filter((d) => d.jobs.some((j) => j.status === 'PROCESSING')).length,
        completed: data.items.filter((d) => d.jobs.some((j) => j.status === 'COMPLETED' || j.status === 'FINALIZED')).length,
        failed: data.items.filter((d) => d.jobs.some((j) => j.status === 'FAILED')).length,
      }
    : null;

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-header-left">
          <LayoutDashboard size={28} className="page-header-icon" />
          <div>
            <h1 className="page-title">Documents Dashboard</h1>
            <p className="page-subtitle">Monitor processing jobs, review and finalize documents</p>
          </div>
        </div>
        <div className="page-header-actions">
          <button className="btn btn-ghost" onClick={() => fetchData()} id="refresh-btn">
            <RefreshCw size={16} /> Refresh
          </button>
          <button className="btn btn-primary" onClick={() => navigate('/upload')} id="upload-btn">
            <Upload size={16} /> Upload Documents
          </button>
        </div>
      </div>

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-value">{stats.total}</span>
            <span className="stat-label">Total Documents</span>
          </div>
          <div className="stat-card stat-card-processing">
            <span className="stat-value">{stats.processing}</span>
            <span className="stat-label">Processing</span>
          </div>
          <div className="stat-card stat-card-completed">
            <span className="stat-value">{stats.completed}</span>
            <span className="stat-label">Completed</span>
          </div>
          <div className="stat-card stat-card-failed">
            <span className="stat-value">{stats.failed}</span>
            <span className="stat-label">Failed</span>
          </div>
        </div>
      )}

      <SearchFilterBar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        statusFilter={status}
        onStatusChange={(v) => { setStatus(v); setPage(1); }}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
      />

      {loading ? (
        <div className="loading-state">
          <Loader2 size={36} className="spin" />
          <p>Loading documents…</p>
        </div>
      ) : (
        <>
          <JobTable documents={data?.items || []} onRefresh={() => fetchData(true)} />

          {data && data.total_pages > 1 && (
            <div className="pagination">
              <button
                className="btn btn-ghost"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                id="prev-page-btn"
              >
                ← Previous
              </button>
              <span className="pagination-info">
                Page {page} of {data.total_pages}
              </span>
              <button
                className="btn btn-ghost"
                disabled={page === data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                id="next-page-btn"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DashboardPage;
