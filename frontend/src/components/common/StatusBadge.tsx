import { Chip, type ChipProps } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AlertCircle, CheckCircle2, Clock, Loader2, Sparkles } from 'lucide-react';
import type { DocumentStatus, ProjectProcessingStatus } from '../../types';

export type StatusVariant =
  | DocumentStatus
  | ProjectProcessingStatus
  | 'demo'
  | 'phase2'
  | 'success'
  | 'info'
  | 'warning'
  | 'error';

interface StatusBadgeProps {
  status: StatusVariant;
  label?: string;
  size?: ChipProps['size'];
}

const STATUS_STYLE_MAP: Record<
  StatusVariant,
  { label: string; color: string; icon?: React.ReactElement }
> = {
  Indexed: {
    label: 'Indexed',
    color: '#10B981',
    icon: <CheckCircle2 size={13} />,
  },
  Processing: {
    label: 'Processing',
    color: '#3B82F6',
    icon: <Loader2 size={13} className="spin-icon" />,
  },
  Uploaded: {
    label: 'Uploaded',
    color: '#F59E0B',
    icon: <Clock size={13} />,
  },
  Failed: {
    label: 'Failed',
    color: '#EF4444',
    icon: <AlertCircle size={13} />,
  },
  idle: {
    label: 'Healthy',
    color: '#10B981',
    icon: <CheckCircle2 size={13} />,
  },
  processing: {
    label: 'Indexing',
    color: '#3B82F6',
    icon: <Loader2 size={13} className="spin-icon" />,
  },
  attention: {
    label: 'Needs Attention',
    color: '#EF4444',
    icon: <AlertCircle size={13} />,
  },
  demo: {
    label: 'Demo Mode',
    color: '#0E7490',
    icon: <Sparkles size={13} />,
  },
  phase2: {
    label: 'Coming in Phase 2',
    color: '#64748B',
    icon: <Clock size={13} />,
  },
  success: {
    label: 'Success',
    color: '#10B981',
  },
  info: {
    label: 'Info',
    color: '#3B82F6',
  },
  warning: {
    label: 'Warning',
    color: '#F59E0B',
  },
  error: {
    label: 'Error',
    color: '#EF4444',
  },
};

export function StatusBadge({ status, label, size = 'small' }: StatusBadgeProps) {
  const config = STATUS_STYLE_MAP[status];

  return (
    <Chip
      size={size}
      icon={config.icon}
      label={label ?? config.label}
      sx={{
        height: size === 'small' ? 24 : 28,
        fontSize: size === 'small' ? '0.75rem' : '0.8125rem',
        fontWeight: 600,
        color: config.color,
        backgroundColor: alpha(config.color, 0.12),
        border: `1px solid ${alpha(config.color, 0.28)}`,
        '& .MuiChip-icon': {
          color: config.color,
          marginLeft: '6px',
        },
        '@keyframes spinIcon': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        '& .spin-icon': {
          animation: 'spinIcon 1.4s linear infinite',
        },
      }}
    />
  );
}
