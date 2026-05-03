import { api } from '../lib/api';
import type {
  Document,
  PaginatedDocuments,
  UploadResponse,
  ReviewUpdateRequest,
  Job,
  DocumentsQueryParams,
} from '../types';

// ── Upload ────────────────────────────────────────────────────────────────

export async function uploadDocuments(files: File[]): Promise<UploadResponse> {
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  const res = await api.post<UploadResponse>('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

// ── List ──────────────────────────────────────────────────────────────────

export async function getDocuments(params: DocumentsQueryParams = {}): Promise<PaginatedDocuments> {
  const res = await api.get<PaginatedDocuments>('/documents', { params });
  return res.data;
}

// ── Detail ────────────────────────────────────────────────────────────────

export async function getDocument(id: string): Promise<Document> {
  const res = await api.get<Document>(`/documents/${id}`);
  return res.data;
}

// ── Review / Edit ─────────────────────────────────────────────────────────

export async function updateReview(id: string, data: ReviewUpdateRequest): Promise<Document> {
  const res = await api.put<Document>(`/documents/${id}/review`, data);
  return res.data;
}

// ── Finalize ──────────────────────────────────────────────────────────────

export async function finalizeDocument(id: string): Promise<Document> {
  const res = await api.post<Document>(`/documents/${id}/finalize`);
  return res.data;
}

// ── Retry ─────────────────────────────────────────────────────────────────

export async function retryJob(jobId: string): Promise<Job> {
  const res = await api.post<Job>(`/jobs/${jobId}/retry`);
  return res.data;
}

// ── Export ────────────────────────────────────────────────────────────────

export function getExportJsonUrl(id: string): string {
  const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
  return `${base}/export/json/${id}`;
}

export function getExportCsvUrl(id: string): string {
  const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
  return `${base}/export/csv/${id}`;
}
