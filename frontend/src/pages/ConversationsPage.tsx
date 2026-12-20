import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Edit3, MessageSquarePlus, MessagesSquare, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { FormDialog } from '../components/common/FormDialog';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { PageHeader } from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { conversationService } from '../services/conversationService';
import { projectService } from '../services/projectService';
import type { Conversation } from '../types';
import { formatRelativeTime } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

export function ConversationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('all');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'createdAt' | 'messageCount'>('updatedAt');

  const [renamingConv, setRenamingConv] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingConv, setDeletingConv] = useState<Conversation | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const params = { search, projectId, sortBy };
  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations(params),
    queryFn: () => conversationService.list(params),
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      conversationService.rename(id, title),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      setRenamingConv(null);
      showToast('Conversation renamed', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Rename failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => conversationService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast('Conversation deleted', 'info');
      setDeletingConv(null);
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const projects = projectsQuery.data ?? [];
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const conversations = conversationsQuery.data ?? [];
  const hasFilters = Boolean(search) || projectId !== 'all' || sortBy !== 'updatedAt';

  return (
    <Box>
      <PageHeader
        title="Conversations"
        subtitle="Review, rename, or resume previous AI documentation Q&A threads across your projects."
        actions={
          <Button
            variant="contained"
            startIcon={<MessageSquarePlus size={16} />}
            onClick={() => navigate('/assistant')}
          >
            New Conversation
          </Button>
        }
      />

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setProjectId('all');
          setSortBy('updatedAt');
        }}
      >
        <Box sx={{ minWidth: { xs: '100%', sm: 260 } }}>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search conversation title or preview..."
          />
        </Box>

        <TextField
          select
          size="small"
          label="Project"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          sx={{ minWidth: 190 }}
        >
          <MenuItem value="all">All Projects</MenuItem>
          {projects.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          label="Sort by"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="updatedAt">Recently Updated</MenuItem>
          <MenuItem value="createdAt">Newest Created</MenuItem>
          <MenuItem value="messageCount">Most Messages</MenuItem>
        </TextField>
      </FilterBar>

      {conversationsQuery.isLoading ? (
        <LoadingSkeleton variant="cards" count={3} />
      ) : conversationsQuery.isError ? (
        <ErrorState
          message={
            conversationsQuery.error instanceof Error
              ? conversationsQuery.error.message
              : 'Unable to load conversations.'
          }
          onRetry={() => void conversationsQuery.refetch()}
        />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare size={26} />}
          title={hasFilters ? 'No matching conversations' : 'No conversations yet'}
          description={
            hasFilters
              ? 'Try clearing your search or project filter.'
              : 'Start a conversation in the AI Assistant to ask questions about your indexed documents.'
          }
          actionLabel={hasFilters ? 'Reset filters' : 'Open AI Assistant'}
          onAction={() => {
            if (hasFilters) {
              setSearch('');
              setProjectId('all');
              setSortBy('updatedAt');
            } else {
              navigate('/assistant');
            }
          }}
        />
      ) : (
        <Stack spacing={1.75}>
          {conversations.map((conv) => {
            const project = projectMap.get(conv.projectId);
            return (
              <Card key={conv.id}>
                <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1.5}
                  >
                    <Box
                      onClick={() => navigate(`/conversations/${conv.id}`)}
                      sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                    >
                      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                        <Typography variant="h5" noWrap>
                          {conv.title}
                        </Typography>
                        {project && (
                          <Chip
                            size="small"
                            label={project.name}
                            sx={{
                              borderLeft: `3px solid ${project.color}`,
                              height: 22,
                              fontSize: '0.72rem',
                            }}
                          />
                        )}
                      </Stack>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          mt: 0.75,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {conv.lastMessagePreview}
                      </Typography>
                    </Box>

                    <Stack direction="row" alignItems="center" spacing={1} sx={{ flexShrink: 0 }}>
                      <Box sx={{ textAlign: 'right', mr: 1 }}>
                        <Typography variant="caption" fontWeight={600} sx={{ display: 'block' }}>
                          {conv.messageCount} messages
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatRelativeTime(conv.updatedAt)}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<ArrowUpRight size={14} />}
                        onClick={() => navigate(`/conversations/${conv.id}`)}
                      >
                        Open
                      </Button>
                      <Tooltip title="Rename conversation">
                        <IconButton
                          aria-label={`Rename ${conv.title}`}
                          size="small"
                          onClick={() => {
                            setRenamingConv(conv);
                            setRenameValue(conv.title);
                          }}
                        >
                          <Edit3 size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete conversation">
                        <IconButton
                          aria-label={`Delete ${conv.title}`}
                          size="small"
                          color="error"
                          onClick={() => setDeletingConv(conv)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      <FormDialog
        open={Boolean(renamingConv)}
        onClose={() => setRenamingConv(null)}
        title="Rename Conversation"
        actions={
          <>
            <Button onClick={() => setRenamingConv(null)} color="inherit">
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={!renameValue.trim() || renameMutation.isPending}
              onClick={() => {
                if (renamingConv) {
                  renameMutation.mutate({ id: renamingConv.id, title: renameValue });
                }
              }}
            >
              Save Title
            </Button>
          </>
        }
      >
        <TextField
          fullWidth
          autoFocus
          label="Conversation Title"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
        />
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deletingConv)}
        title="Delete Conversation?"
        description={`Delete "${deletingConv?.title ?? ''}" and all of its messages?`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onClose={() => setDeletingConv(null)}
        onConfirm={() => {
          if (deletingConv) deleteMutation.mutate(deletingConv.id);
        }}
      />
    </Box>
  );
}
