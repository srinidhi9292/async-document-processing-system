import React from 'react';
import { Search, SlidersHorizontal, ArrowUpDown } from 'lucide-react';

interface SearchFilterBarProps {
  search: string;
  onSearchChange: (v: string) => void;
  statusFilter: string;
  onStatusChange: (v: string) => void;
  sortBy: string;
  onSortByChange: (v: string) => void;
  sortOrder: 'asc' | 'desc';
  onSortOrderChange: (v: 'asc' | 'desc') => void;
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'FINALIZED', label: 'Finalized' },
];

const SORT_OPTIONS = [
  { value: 'upload_timestamp', label: 'Upload Date' },
  { value: 'original_filename', label: 'Filename' },
  { value: 'file_size', label: 'File Size' },
  { value: 'extracted_status', label: 'Status' },
];

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  search,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
}) => {
  return (
    <div className="filter-bar">
      <div className="filter-search">
        <Search size={16} className="filter-icon" />
        <input
          type="text"
          className="filter-input"
          placeholder="Search by filename…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          id="search-input"
        />
      </div>

      <div className="filter-group">
        <SlidersHorizontal size={16} className="filter-icon-static" />
        <select
          className="filter-select"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          id="status-filter"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <ArrowUpDown size={16} className="filter-icon-static" />
        <select
          className="filter-select"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value)}
          id="sort-by"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <button
          className="sort-order-btn"
          onClick={() => onSortOrderChange(sortOrder === 'asc' ? 'desc' : 'asc')}
          title={`Currently: ${sortOrder}`}
          id="sort-order-btn"
        >
          {sortOrder === 'asc' ? '↑' : '↓'}
        </button>
      </div>
    </div>
  );
};
