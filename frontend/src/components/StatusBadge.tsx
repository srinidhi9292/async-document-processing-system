import React from 'react';
import type { JobStatus } from '../types';

interface StatusBadgeProps {
  status: JobStatus | string;
}

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  QUEUED:     { label: 'Queued',     cls: 'badge-queued' },
  PROCESSING: { label: 'Processing', cls: 'badge-processing' },
  COMPLETED:  { label: 'Completed',  cls: 'badge-completed' },
  FAILED:     { label: 'Failed',     cls: 'badge-failed' },
  FINALIZED:  { label: 'Finalized',  cls: 'badge-finalized' },
  pending:    { label: 'Pending',    cls: 'badge-queued' },
  completed:  { label: 'Extracted',  cls: 'badge-completed' },
  failed:     { label: 'Failed',     cls: 'badge-failed' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const config = STATUS_CONFIG[status] || { label: status, cls: 'badge-queued' };
  return <span className={`badge ${config.cls}`}>{config.label}</span>;
};
