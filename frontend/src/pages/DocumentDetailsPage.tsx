import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid2,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  FileText,
  Hash,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { StatusBadge } from '../components/common/StatusBadge';
import { ProcessingStatus } from '../components/documents/ProcessingStatus';
import { PageHeader } from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { documentService } from '../services/documentService';
import { projectService } from '../services/projectService';
import { formatBytes, formatDateTime } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

export function DocumentDetailsPage() {
  const { documentId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'chunks' | 'extracted' | 'pipeline'>('chunks');
  const [chunkSearch, setChunkSearch] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const docQuery = useQuery({
    queryKey: queryKeys.document(documentId),
    queryFn: () => documentService.getById(documentId),
    enabled: Boolean(documentId),
    refetchInterval: (query) => {
      if (API_CONFIG.useMockServices) return false;
      const status = query.state.data?.document.status;
      return status === 'Uploaded' || status === 'Processing' ? 2000 : false;
    },
  });

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const reprocessMutation = useMutation({
    mutationFn: () => documentService.reprocess(documentId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries();
      showToast(`"${updated.filename}" reprocessed (${updated.chunkCount} chunks)`, 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Reprocess failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => documentService.remove(documentId),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast('Document removed from demo workspace', 'info');
      navigate('/documents');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  if (docQuery.isLoading) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (docQuery.isError || !docQuery.data) {
    return (
      <ErrorState
        title="Document not found"
        message={
          docQuery.error instanceof Error
            ? docQuery.error.message
            : 'The requested document could not be found.'
        }
        onRetry={() => navigate('/documents')}
      />
    );
  }

  const { document, chunks } = docQuery.data;
  const project = (projectsQuery.data ?? []).find((p) => p.id === document.projectId);

  const filteredChunks = chunks.filter((chunk) => {
    if (!chunkSearch.trim()) return true;
    const q = chunkSearch.toLowerCase();
    return (
      chunk.sectionHeading.toLowerCase().includes(q) ||
      chunk.content.toLowerCase().includes(q)
    );
  });

  return (
    <Box>
      <PageHeader
        title={document.filename}
        subtitle={`Project: ${project?.name ?? document.projectId} • ${document.fileType.toUpperCase()} • ${formatBytes(document.sizeBytes)}`}
        badge={<StatusBadge status={document.status} />}
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<ArrowLeft size={16} />}
              onClick={() => navigate('/documents')}
            >
              Documents
            </Button>
            <Button
              variant="outlined"
              startIcon={<Download size={16} />}
              onClick={() =>
                void documentService.downloadDocument(document).catch((err) => {
                  showToast(err instanceof Error ? err.message : 'Download failed', 'error');
                })
              }
            >
              {API_CONFIG.useMockServices ? 'Download Demo File' : 'Download Source File'}
            </Button>
            <Button
              variant="contained"
              startIcon={<RefreshCw size={16} />}
              disabled={reprocessMutation.isPending}
              onClick={() => reprocessMutation.mutate()}
            >
              {reprocessMutation.isPending
                ? 'Reprocessing...'
                : API_CONFIG.useMockServices
                ? 'Reprocess Demo'
                : 'Reprocess'}
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<Trash2 size={16} />}
              onClick={() => setDeleteOpen(true)}
            >
              Delete
            </Button>
          </>
        }
      />

      {document.isDemo && (
        <Alert severity="info" variant="outlined" sx={{ mb: 3 }}>
          Phase 1 Demo Inspection: Chunks and extracted text are stored locally in mock memory. No
          real vector embeddings were generated.
        </Alert>
      )}

      <Grid2 container spacing={2.5} sx={{ mb: 3 }}>
        <Grid2 size={{ xs: 12, lg: 5 }}>
          <Card sx={{ mb: 2.5 }}>
            <CardContent>
              <Typography variant="h5" gutterBottom>
                Document Metadata
              </Typography>
              <Divider sx={{ mb: 1.75 }} />
              <Stack spacing={1.25}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Project
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => navigate(`/projects/${document.projectId}`)}
                    sx={{ p: 0, minWidth: 'auto' }}
                  >
                    {project?.name ?? document.projectId}
                  </Button>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    File Type
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {document.fileType.toUpperCase()}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    File Size
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatBytes(document.sizeBytes)}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Indexed Chunks
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {chunks.length}
                  </Typography>
                </Stack>
                {document.pageCount && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Page Count
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {document.pageCount} pages
                    </Typography>
                  </Stack>
                )}
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Uploaded At
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatDateTime(document.uploadedAt)}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Last Updated
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatDateTime(document.updatedAt)}
                  </Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          <ProcessingStatus
            stages={document.stages}
            status={document.status}
            errorMessage={document.errorMessage}
            isDemo={document.isDemo}
            onRetry={() => reprocessMutation.mutate()}
            retrying={reprocessMutation.isPending}
          />
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
              <Tabs value={tab} onChange={(_e, next) => setTab(next)}>
                <Tab value="chunks" label={`Chunk Preview (${chunks.length})`} />
                <Tab value="extracted" label="Extracted Text Preview" />
                <Tab value="pipeline" label="Indexing Diagnostics" />
              </Tabs>
            </Box>

            <CardContent sx={{ p: 2.5 }}>
              {tab === 'chunks' && (
                <Box>
                  <Box sx={{ mb: 2 }}>
                    <SearchBar
                      value={chunkSearch}
                      onChange={setChunkSearch}
                      placeholder="Filter chunks by section heading or content..."
                    />
                  </Box>

                  {filteredChunks.length === 0 ? (
                    <EmptyState
                      icon={<FileText size={24} />}
                      title="No chunks available"
                      description={
                        document.status === 'Failed'
                          ? 'Processing failed before chunks were generated. Reprocess the document to generate chunks.'
                          : chunks.length === 0
                          ? `This document has not completed indexing yet. Click ${
                              API_CONFIG.useMockServices ? 'Reprocess Demo' : 'Reprocess'
                            } to generate chunks.`
                          : 'No chunks match your filter text.'
                      }
                      actionLabel={
                        chunks.length === 0
                          ? API_CONFIG.useMockServices
                            ? 'Reprocess Demo'
                            : 'Reprocess'
                          : 'Clear filter'
                      }
                      onAction={() => {
                        if (chunks.length === 0) {
                          reprocessMutation.mutate();
                        } else {
                          setChunkSearch('');
                        }
                      }}
                    />
                  ) : (
                    <Stack spacing={1.75}>
                      {filteredChunks.map((chunk) => (
                        <Paper
                          key={chunk.id}
                          variant="outlined"
                          sx={{ p: 2, borderRadius: 2 }}
                        >
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            justifyContent="space-between"
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            spacing={1}
                            sx={{ mb: 1 }}
                          >
                            <Stack direction="row" alignItems="center" spacing={1}>
                              <Chip
                                size="small"
                                icon={<Hash size={12} />}
                                label={`Chunk ${chunk.chunkIndex + 1}`}
                                color="primary"
                                variant="outlined"
                              />
                              <Typography variant="subtitle2" fontWeight={700}>
                                {chunk.sectionHeading}
                              </Typography>
                            </Stack>

                            <Stack direction="row" spacing={1}>
                              {chunk.pageNumber && (
                                <Chip size="small" label={`Page ${chunk.pageNumber}`} />
                              )}
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`${chunk.tokenCount} tokens • ${chunk.charCount} chars`}
                              />
                            </Stack>
                          </Stack>
                          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                            {chunk.content}
                          </Typography>
                        </Paper>
                      ))}
                    </Stack>
                  )}
                </Box>
              )}

              {tab === 'extracted' && (
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                    Extracted Text Preview
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Cleaned text representation used for demo chunking and local text search.
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '0.8125rem',
                      whiteSpace: 'pre-wrap',
                      maxHeight: 540,
                      overflowY: 'auto',
                    }}
                  >
                    {document.rawContent || document.extractedPreview}
                  </Paper>
                </Box>
              )}

              {tab === 'pipeline' && (
                <Stack spacing={2}>
                  <Alert severity={document.status === 'Failed' ? 'error' : 'info'} variant="outlined">
                    {document.errorMessage ??
                      (document.isDemo
                        ? 'All simulated pipeline diagnostics are healthy. Vector dimension target for Phase 2 MongoDB Atlas Vector Search: 768.'
                        : 'Document chunks and 768-dimension vector embeddings are indexed in MongoDB.')}
                  </Alert>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Pipeline Configuration Snapshot
                    </Typography>
                    <Stack spacing={1}>
                      <Typography variant="body2" color="text.secondary">
                        • Document ID: <code>{document.id}</code>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        • Target Project ID: <code>{document.projectId}</code>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        • Embedding Stage Mode:{' '}
                        <code>
                          {document.isDemo ? 'Simulated (Phase 1 Demo)' : 'Live AI Embedding Provider'}
                        </code>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        • Vector Storage:{' '}
                        <code>MongoDB DocumentChunks (768-dim)</code>
                      </Typography>
                    </Stack>
                  </Paper>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Document?"
        description={`Remove "${document.filename}" and its ${chunks.length} indexed chunk(s)?`}
        confirmLabel="Delete Document"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Box>
  );
}
