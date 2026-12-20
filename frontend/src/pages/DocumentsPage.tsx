import {
  Alert,
  Box,
  Button,
  MenuItem,
  TextField,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { DocumentTable, type DocumentSortField } from '../components/documents/DocumentTable';
import { UploadDropzone } from '../components/documents/UploadDropzone';
import { PageHeader } from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { documentService } from '../services/documentService';
import { projectService } from '../services/projectService';
import type { DocumentFileType, DocumentRecord, DocumentStatus } from '../types';
import { queryKeys } from '../utils/queryKeys';

export function DocumentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('all');
  const [fileType, setFileType] = useState<DocumentFileType | 'all'>('all');
  const [status, setStatus] = useState<DocumentStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<DocumentSortField>('uploadedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState<DocumentRecord | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const queryParams = { search, projectId, fileType, status, sortBy, sortOrder };
  const docsQuery = useQuery({
    queryKey: queryKeys.documents(queryParams),
    queryFn: () => documentService.list(queryParams),
    refetchInterval: (query) => {
      if (API_CONFIG.useMockServices) return false;
      const list = query.state.data ?? [];
      return list.some((d) => d.status === 'Uploaded' || d.status === 'Processing') ? 2000 : false;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast(`Deleted "${deletingDoc?.filename ?? ''}"`, 'info');
      setDeletingDoc(null);
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const handleReprocess = async (doc: DocumentRecord) => {
    setReprocessingId(doc.id);
    showToast(`Reprocessing "${doc.filename}" (Demo)...`, 'info');
    try {
      const updated = await documentService.reprocess(doc.id);
      void queryClient.invalidateQueries();
      showToast(`"${updated.filename}" indexed with ${updated.chunkCount} chunks`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reprocess failed', 'error');
    } finally {
      setReprocessingId(null);
    }
  };

  const handleSortChange = (field: DocumentSortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'filename' ? 'asc' : 'desc');
    }
  };

  const projects = projectsQuery.data ?? [];
  const documents = docsQuery.data ?? [];
  const hasFilters =
    Boolean(search) || projectId !== 'all' || fileType !== 'all' || status !== 'all';

  return (
    <Box>
      <PageHeader
        title="All Documents"
        subtitle="Inspect uploaded files, demo chunking progress, and indexing statuses across all projects."
        actions={
          <Button
            variant="contained"
            startIcon={<UploadCloud size={16} />}
            onClick={() => setUploadOpen(true)}
          >
            Upload Document
          </Button>
        }
      />

      {API_CONFIG.useMockServices && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2.5 }}>
          Phase 1 simulates file upload, text extraction, and chunk creation in browser memory. Real
          storage, parsers, and vector embeddings execute in Phase 2.
        </Alert>
      )}

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setProjectId('all');
          setFileType('all');
          setStatus('all');
        }}
      >
        <Box sx={{ minWidth: { xs: '100%', sm: 240 } }}>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Filter by filename or excerpt..."
          />
        </Box>

        <TextField
          select
          size="small"
          label="Project"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          sx={{ minWidth: 185 }}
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
          label="File Type"
          value={fileType}
          onChange={(e) => setFileType(e.target.value as DocumentFileType | 'all')}
          sx={{ minWidth: 130 }}
        >
          <MenuItem value="all">All Types</MenuItem>
          <MenuItem value="pdf">PDF</MenuItem>
          <MenuItem value="md">Markdown</MenuItem>
          <MenuItem value="txt">TXT</MenuItem>
        </TextField>

        <TextField
          select
          size="small"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as DocumentStatus | 'all')}
          sx={{ minWidth: 145 }}
        >
          <MenuItem value="all">All Statuses</MenuItem>
          <MenuItem value="Indexed">Indexed</MenuItem>
          <MenuItem value="Processing">Processing</MenuItem>
          <MenuItem value="Uploaded">Uploaded</MenuItem>
          <MenuItem value="Failed">Failed</MenuItem>
        </TextField>
      </FilterBar>

      {docsQuery.isLoading ? (
        <LoadingSkeleton variant="table" count={5} />
      ) : docsQuery.isError ? (
        <ErrorState
          message={
            docsQuery.error instanceof Error ? docsQuery.error.message : 'Unable to load documents.'
          }
          onRetry={() => void docsQuery.refetch()}
        />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<FileText size={26} />}
          title={hasFilters ? 'No matching documents' : 'No documents uploaded yet'}
          description={
            hasFilters
              ? 'No documents match your active search or filter criteria.'
              : 'Upload a PDF, Markdown, or text file to simulate indexing and query it with the AI Assistant.'
          }
          actionLabel={hasFilters ? 'Reset filters' : 'Upload Document'}
          onAction={() => {
            if (hasFilters) {
              setSearch('');
              setProjectId('all');
              setFileType('all');
              setStatus('all');
            } else {
              setUploadOpen(true);
            }
          }}
        />
      ) : (
        <DocumentTable
          documents={documents}
          projects={projects}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          onView={(doc) => navigate(`/documents/${doc.id}`)}
          onReprocess={handleReprocess}
          onDelete={(doc) => setDeletingDoc(doc)}
          reprocessingId={reprocessingId}
        />
      )}

      <UploadDropzone
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        projects={projects}
        defaultProjectId={projectId !== 'all' ? projectId : projects[0]?.id}
        onUploadComplete={(doc) => {
          void queryClient.invalidateQueries();
          showToast(`Processed "${doc.filename}" (${doc.status})`, doc.status === 'Failed' ? 'warning' : 'success');
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingDoc)}
        title="Delete Document?"
        description={`Delete "${deletingDoc?.filename ?? ''}" and its ${deletingDoc?.chunkCount ?? 0} demo chunk(s)?`}
        confirmLabel="Delete Document"
        loading={deleteMutation.isPending}
        onClose={() => setDeletingDoc(null)}
        onConfirm={() => {
          if (deletingDoc) deleteMutation.mutate(deletingDoc.id);
        }}
      />
    </Box>
  );
}
