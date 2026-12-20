import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FolderPlus,
  GitBranch,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { ActivityEvent } from '../../types';
import { formatRelativeTime } from '../../utils/formatters';

interface ActivityTimelineProps {
  events: ActivityEvent[];
  maxItems?: number;
}

const EVENT_ICON_MAP = {
  project_created: { icon: FolderPlus, color: '#0E7490' },
  project_updated: { icon: FolderPlus, color: '#64748B' },
  document_uploaded: { icon: FilePlus2, color: '#3B82F6' },
  document_indexed: { icon: CheckCircle2, color: '#10B981' },
  document_failed: { icon: AlertCircle, color: '#EF4444' },
  document_reprocessed: { icon: RefreshCw, color: '#10B981' },
  document_deleted: { icon: Trash2, color: '#F59E0B' },
  ai_query: { icon: MessageSquare, color: '#0891B2' },
  conversation_created: { icon: MessageSquare, color: '#0E7490' },
  github_preview: { icon: GitBranch, color: '#64748B' },
} as const;

export function ActivityTimeline({ events, maxItems }: ActivityTimelineProps) {
  const items = maxItems ? events.slice(0, maxItems) : events;

  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
        No activity recorded yet in this scope.
      </Typography>
    );
  }

  return (
    <Stack spacing={2}>
      {items.map((event, index) => {
        const meta = EVENT_ICON_MAP[event.type] ?? { icon: CheckCircle2, color: '#64748B' };
        const Icon = meta.icon;
        const isLast = index === items.length - 1;

        return (
          <Stack key={event.id} direction="row" spacing={1.75} alignItems="flex-start">
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: meta.color,
                  backgroundColor: alpha(meta.color, 0.12),
                  flexShrink: 0,
                }}
              >
                <Icon size={15} />
              </Box>
              {!isLast && (
                <Box
                  sx={(theme) => ({
                    width: '1px',
                    height: 24,
                    mt: 0.75,
                    backgroundColor: theme.palette.divider,
                  })}
                />
              )}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0, pb: isLast ? 0 : 0.5 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                spacing={0.5}
              >
                <Typography variant="body2" fontWeight={600}>
                  {event.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                  {formatRelativeTime(event.timestamp)}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                {event.description}
              </Typography>
            </Box>
          </Stack>
        );
      })}
    </Stack>
  );
}
