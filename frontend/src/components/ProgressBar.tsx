import React from 'react';

interface ProgressBarProps {
  percentage: number;
  stage?: string;
  status?: string;
}

const STATUS_COLOR: Record<string, string> = {
  QUEUED:     'var(--clr-queued)',
  PROCESSING: 'var(--clr-processing)',
  COMPLETED:  'var(--clr-completed)',
  FAILED:     'var(--clr-failed)',
  FINALIZED:  'var(--clr-finalized)',
};

const STAGE_LABELS: Record<string, string> = {
  queued:              'Queued',
  document_received:   'Document Received',
  parsing_started:     'Parsing Started',
  parsing_completed:   'Parsing Completed',
  extraction_started:  'Extraction Started',
  extraction_completed:'Extraction Completed',
  final_result_stored: 'Storing Result',
  job_completed:       'Completed',
  job_failed:          'Failed',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({ percentage, stage, status = 'PROCESSING' }) => {
  const pct = Math.min(100, Math.max(0, percentage));
  const color = STATUS_COLOR[status] || 'var(--clr-processing)';
  const stageLabel = stage ? (STAGE_LABELS[stage] || stage) : '';

  return (
    <div className="progress-container">
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{
            width: `${pct}%`,
            background: status === 'FAILED'
              ? 'var(--clr-failed)'
              : `linear-gradient(90deg, ${color}cc, ${color})`,
          }}
        />
      </div>
      <div className="progress-meta">
        <span className="progress-stage">{stageLabel}</span>
        <span className="progress-pct">{pct.toFixed(0)}%</span>
      </div>
    </div>
  );
};
