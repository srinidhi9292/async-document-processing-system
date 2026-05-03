import React, { useState, useEffect } from 'react';
import { Save, CheckCircle, Tag, AlignLeft, BookOpen, Loader2 } from 'lucide-react';
import type { Document } from '../types';
import { updateReview, finalizeDocument } from '../services/documentService';
import toast from 'react-hot-toast';

interface ReviewFormProps {
  document: Document;
  onUpdate: (updated: Document) => void;
}

export const ReviewForm: React.FC<ReviewFormProps> = ({ document: doc, onUpdate }) => {
  const [title, setTitle] = useState(doc.title || '');
  const [category, setCategory] = useState(doc.category || '');
  const [summary, setSummary] = useState(doc.summary || '');
  const [keywords, setKeywords] = useState('');
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  useEffect(() => {
    setTitle(doc.title || '');
    setCategory(doc.category || '');
    setSummary(doc.summary || '');
    if (doc.keywords) {
      try {
        const parsed = JSON.parse(doc.keywords);
        setKeywords(Array.isArray(parsed) ? parsed.join(', ') : doc.keywords);
      } catch {
        setKeywords(doc.keywords);
      }
    }
  }, [doc]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const kwArray = keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const updated = await updateReview(doc.id, {
        title,
        category,
        summary,
        keywords: JSON.stringify(kwArray),
      });
      onUpdate(updated);
      toast.success('Changes saved successfully');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      const updated = await finalizeDocument(doc.id);
      onUpdate(updated);
      toast.success('Document finalized!');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setFinalizing(false);
    }
  };

  const isFinalized = doc.is_finalized;

  return (
    <div className="review-form">
      <div className="review-field">
        <label htmlFor="review-title" className="review-label">
          <BookOpen size={14} /> Title
        </label>
        <input
          id="review-title"
          type="text"
          className="review-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isFinalized}
          placeholder="Document title…"
        />
      </div>

      <div className="review-field">
        <label htmlFor="review-category" className="review-label">
          <Tag size={14} /> Category
        </label>
        <input
          id="review-category"
          type="text"
          className="review-input"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          disabled={isFinalized}
          placeholder="e.g. Technical Report, Legal Document…"
        />
      </div>

      <div className="review-field">
        <label htmlFor="review-summary" className="review-label">
          <AlignLeft size={14} /> Summary
        </label>
        <textarea
          id="review-summary"
          className="review-textarea"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          disabled={isFinalized}
          placeholder="Document summary…"
          rows={4}
        />
      </div>

      <div className="review-field">
        <label htmlFor="review-keywords" className="review-label">
          <Tag size={14} /> Keywords (comma-separated)
        </label>
        <input
          id="review-keywords"
          type="text"
          className="review-input"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          disabled={isFinalized}
          placeholder="keyword1, keyword2, keyword3…"
        />
      </div>

      {!isFinalized && (
        <div className="review-actions">
          <button
            className="btn btn-secondary"
            onClick={handleSave}
            disabled={saving}
            id="save-review-btn"
          >
            {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            Save Changes
          </button>
          <button
            className="btn btn-success"
            onClick={handleFinalize}
            disabled={finalizing}
            id="finalize-btn"
          >
            {finalizing ? <Loader2 size={16} className="spin" /> : <CheckCircle size={16} />}
            Finalize Document
          </button>
        </div>
      )}

      {isFinalized && (
        <div className="finalized-banner">
          <CheckCircle size={18} />
          This document has been finalized and is read-only.
        </div>
      )}
    </div>
  );
};
