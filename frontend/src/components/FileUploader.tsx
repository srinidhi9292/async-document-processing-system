import React, { useCallback, useState } from 'react';
import { Upload, FileText, X, AlertCircle } from 'lucide-react';
import { uploadDocuments } from '../services/documentService';
import type { UploadResponse } from '../types';

interface FileUploaderProps {
  onSuccess?: (result: UploadResponse) => void;
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

export const FileUploader: React.FC<FileUploaderProps> = ({ onSuccess }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const arr = Array.from(incoming);
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      return [...prev, ...arr.filter((f) => !names.has(f.name))];
    });
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  }, []);

  const handleUpload = async () => {
    if (!files.length) return;
    setUploading(true);
    setErrors([]);
    try {
      const result = await uploadDocuments(files);
      if (result.errors.length > 0) {
        setErrors(result.errors.map((e) => `${e.filename}: ${e.error}`));
      }
      if (result.uploaded.length > 0) {
        setFiles([]);
        onSuccess?.(result);
      }
    } catch (err: any) {
      setErrors([err.message]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="uploader-card">
      <div
        className={`drop-zone ${isDragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <Upload size={40} className="drop-icon" />
        <p className="drop-title">Drop files here or click to browse</p>
        <p className="drop-subtitle">PDF, DOCX, TXT, CSV, JSON, MD · Max 50 MB each</p>
        <input
          id="file-input"
          type="file"
          multiple
          hidden
          accept=".pdf,.docx,.doc,.txt,.csv,.json,.md"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="file-item">
              <FileText size={18} className="file-icon" />
              <span className="file-name">{f.name}</span>
              <span className="file-size">{formatBytes(f.size)}</span>
              <button className="icon-btn" onClick={() => removeFile(i)} title="Remove">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {errors.length > 0 && (
        <div className="upload-errors">
          {errors.map((e, i) => (
            <div key={i} className="upload-error-item">
              <AlertCircle size={14} />
              <span>{e}</span>
            </div>
          ))}
        </div>
      )}

      <button
        className="btn btn-primary upload-btn"
        onClick={handleUpload}
        disabled={!files.length || uploading}
        id="upload-submit-btn"
      >
        {uploading ? (
          <>
            <span className="spinner" />
            Uploading…
          </>
        ) : (
          <>
            <Upload size={16} />
            Upload {files.length > 0 ? `${files.length} File${files.length > 1 ? 's' : ''}` : 'Files'}
          </>
        )}
      </button>
    </div>
  );
};
