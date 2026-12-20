import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AlertCircle, CheckCircle2, Circle, Loader2, RefreshCw } from 'lucide-react';
import { API_CONFIG } from '../../services/apiClient';
import type { DocumentStatus, ProcessingStageItem } from '../../types';
import { formatDateTime } from '../../utils/formatters';

interface ProcessingStatusProps {
  stages: ProcessingStageItem[];
  status: DocumentStatus;
  errorMessage?: string;
  isDemo?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
}

export function ProcessingStatus({
  stages,
  status,
  errorMessage,
  isDemo = API_CONFIG.useMockServices,
  onRetry,
  retrying = false,
}: ProcessingStatusProps) {
  const completedCount = stages.filter((s) => s.state === 'completed').length;
  const progressPct = Math.round((completedCount / Math.max(stages.length, 1)) * 100);

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h5">Document Processing Pipeline</Typography>
          <Typography variant="caption" color="text.secondary">
            {isDemo
              ? 'Phase 1 simulated 7-stage pipeline (real workers and vector embeddings run in Phase 2).'
              : 'Persisted backend ingestion job stages.'}
          </Typography>
        </Box>
        <Typography variant="caption" fontWeight={700} color="primary.main">
          {completedCount} / {stages.length} stages ({progressPct}%)
        </Typography>
      </Stack>

      <LinearProgress
        variant="determinate"
        value={progressPct}
        color={status === 'Failed' ? 'error' : status === 'Indexed' ? 'success' : 'primary'}
        sx={{ height: 6, borderRadius: 3, mb: 2.5 }}
      />

      {status === 'Failed' && errorMessage && (
        <Alert
          severity="error"
          sx={{ mb: 2.5 }}
          action={
            onRetry && (
              <Button
                color="inherit"
                size="small"
                startIcon={<RefreshCw size={14} />}
                onClick={onRetry}
                disabled={retrying}
              >
                {retrying ? 'Retrying...' : 'Retry'}
              </Button>
            )
          }
        >
          {errorMessage}
        </Alert>
      )}

      <Stack spacing={1.5}>
        {stages.map((stage, index) => {
          const isCompleted = stage.state === 'completed';
          const isInProgress = stage.state === 'in_progress';
          const isFailed = stage.state === 'failed';

          const color = isFailed
            ? '#EF4444'
            : isCompleted
            ? '#10B981'
            : isInProgress
            ? '#3B82F6'
            : '#94A3B8';

          return (
            <Stack
              key={stage.key}
              direction="row"
              spacing={1.5}
              alignItems="flex-start"
              sx={(theme) => ({
                p: 1.25,
                borderRadius: 2,
                border: `1px solid ${
                  isInProgress || isFailed ? alpha(color, 0.35) : theme.palette.divider
                }`,
                backgroundColor:
                  isInProgress || isFailed ? alpha(color, 0.05) : 'transparent',
              })}
            >
              <Box
                sx={{
                  mt: 0.2,
                  color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  '@keyframes spinStage': {
                    from: { transform: 'rotate(0deg)' },
                    to: { transform: 'rotate(360deg)' },
                  },
                  '& .spin': {
                    animation: 'spinStage 1.3s linear infinite',
                  },
                }}
              >
                {isCompleted ? (
                  <CheckCircle2 size={18} />
                ) : isFailed ? (
                  <AlertCircle size={18} />
                ) : isInProgress ? (
                  <Loader2 size={18} className="spin" />
                ) : (
                  <Circle size={18} />
                )}
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                >
                  <Typography variant="body2" fontWeight={600}>
                    {index + 1}. {stage.label}
                  </Typography>
                  {stage.timestamp && (
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(stage.timestamp)}
                    </Typography>
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {stage.detail ?? stage.description}
                </Typography>
              </Box>
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}
