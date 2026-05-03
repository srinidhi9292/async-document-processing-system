// ── Job ──────────────────────────────────────────────────────────────────

export type JobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'FINALIZED';

export interface Job {
  id: string;
  document_id: string;
  celery_task_id: string | null;
  status: JobStatus;
  progress_percentage: number;
  current_stage: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

// ── Document ──────────────────────────────────────────────────────────────

export type ExtractedStatus = 'pending' | 'completed' | 'failed';

export interface Document {
  id: string;
  original_filename: string;
  stored_filename: string;
  file_type: string;
  file_size: number;
  upload_timestamp: string;
  parsed_text: string | null;
  title: string | null;
  category: string | null;
  summary: string | null;
  keywords: string | null;
  extracted_status: ExtractedStatus;
  is_finalized: boolean;
  jobs: Job[];
}

export interface DocumentListItem {
  id: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  upload_timestamp: string;
  extracted_status: ExtractedStatus;
  is_finalized: boolean;
  jobs: Job[];
}

export interface PaginatedDocuments {
  items: DocumentListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface UploadResponse {
  uploaded: Document[];
  errors: { filename: string; error: string }[];
}

// ── Review ────────────────────────────────────────────────────────────────

export interface ReviewUpdateRequest {
  title?: string;
  category?: string;
  summary?: string;
  keywords?: string;
}

// ── Progress Event ────────────────────────────────────────────────────────

export interface ProgressEvent {
  job_id: string;
  status: JobStatus;
  current_stage: string;
  progress_percentage: number;
  timestamp: string;
}

// ── Query Params ──────────────────────────────────────────────────────────

export interface DocumentsQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
