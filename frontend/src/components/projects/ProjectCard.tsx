import {
  Box,
  Card,
  CardActions,
  CardContent,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Edit3, FileText, Layers, Trash2 } from 'lucide-react';
import type { Project } from '../../types';
import { formatRelativeTime } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';
import { PROJECT_ICON_MAP } from './projectIcons';

interface ProjectCardProps {
  project: Project;
  onOpen: (projectId: string) => void;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export function ProjectCard({ project, onOpen, onEdit, onDelete }: ProjectCardProps) {
  const Icon = PROJECT_ICON_MAP[project.icon] ?? Layers;

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        '&:hover': {
          borderColor: alpha(project.color, 0.55),
          transform: 'translateY(-2px)',
        },
        transition: 'border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease',
      }}
    >
      <CardContent
        onClick={() => onOpen(project.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onOpen(project.id);
          }
        }}
        aria-label={`Open ${project.name}`}
        role="button"
        tabIndex={0}
        sx={{
          flex: 1,
          cursor: 'pointer',
          p: 2.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          '&:focus-visible': {
            outline: `3px solid ${alpha(project.color, 0.4)}`,
            outlineOffset: -3,
          },
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: project.color,
              backgroundColor: alpha(project.color, 0.12),
              flexShrink: 0,
            }}
          >
            <Icon size={20} />
          </Box>
          <StatusBadge status={project.processingStatus} />
        </Stack>

        <Box>
          <Typography variant="h4" gutterBottom noWrap>
            {project.name}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              minHeight: 42,
            }}
          >
            {project.description}
          </Typography>
        </Box>

        <Stack direction="row" spacing={2.5} sx={{ mt: 'auto', pt: 1 }}>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <FileText size={14} />
            <Typography variant="caption" fontWeight={600}>
              {project.documentCount} docs
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Layers size={14} />
            <Typography variant="caption" fontWeight={600}>
              {project.chunkCount} chunks
            </Typography>
          </Stack>
        </Stack>
      </CardContent>

      <Divider />

      <CardActions sx={{ px: 2.5, py: 1.25, justifyContent: 'space-between' }}>
        <Typography variant="caption" color="text.secondary">
          Updated {formatRelativeTime(project.recentActivityAt)}
        </Typography>
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit project">
            <IconButton
              aria-label={`Edit ${project.name}`}
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(project);
              }}
            >
              <Edit3 size={15} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete project">
            <IconButton
              aria-label={`Delete ${project.name}`}
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(project);
              }}
            >
              <Trash2 size={15} />
            </IconButton>
          </Tooltip>
        </Stack>
      </CardActions>
    </Card>
  );
}
