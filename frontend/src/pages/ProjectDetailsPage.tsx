import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Grid2,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  FileText,
  Layers,
  MessagesSquare,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { AssistantWorkspace } from '../components/assistant/AssistantWorkspace';
import { ActivityTimeline } from '../components/common/ActivityTimeline';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { DocumentTable, type DocumentSortField } from '../components/documents/DocumentTable';
import { UploadDropzone } from '../components/documents/UploadDropzone';
import { PageHeader } from '../components/layout/PageHeader';
import { projectSchema, type ProjectFormValues } from '../components/projects/projectFormSchema';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { conversationService } from '../services/conversationService';
import { dashboardService } from '../services/dashboardService';
import { documentService } from '../services/documentService';
import { projectService } from '../services/projectService';
import type { DocumentFileType, DocumentRecord, DocumentStatus } from '../types';
import { formatDate, formatRelativeTime } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

export type ProjectTabKey = 'overview' | 'documents' | 'assistant' | 'activity' | 'settings';

interface ProjectDetailsPageProps {
  initialTab?: ProjectTabKey;
}

export function ProjectDetailsPage({ initialTab = 'overview' }: ProjectDetailsPageProps) {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ProjectTabKey>(initialTab);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState<DocumentRecord | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);

  // Documents tab filters
  const [docSearch, setDocSearch] = useState('');
  const [docType, setDocType] = useState<DocumentFileType | 'all'>('all');
  const [docStatus, setDocStatus] = useState<DocumentStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<DocumentSortField>('uploadedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, projectId]);

  const projectQuery = useQuery({
    queryKey: queryKeys.project(projectId),
    queryFn: () => projectService.getById(projectId),
    enabled: Boolean(projectId),
  });

  const allProjectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const docsQuery = useQuery({
    queryKey: queryKeys.documents({
      projectId,
      search: docSearch,
      fileType: docType,
      status: docStatus,
      sortBy,
      sortOrder,
    }),
    queryFn: () =>
      documentService.list({
        projectId,
        search: docSearch,
        fileType: docType,
        status: docStatus,
        sortBy,
        sortOrder,
      }),
    enabled: Boolean(projectId),
    refetchInterval: (query) => {
      if (API_CONFIG.useMockServices) return false;
      const list = query.state.data ?? [];
      return list.some((d) => d.status === 'Uploaded' || d.status === 'Processing') ? 2000 : false;
    },
  });

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations({ projectId }),
    queryFn: () => conversationService.list({ projectId }),
    enabled: Boolean(projectId),
  });

  const activityQuery = useQuery({
    queryKey: queryKeys.activity(projectId),
    queryFn: () => dashboardService.listActivity(projectId),
    enabled: Boolean(projectId),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: '',
      description: '',
      color: '#0E7490',
      icon: 'layers',
      defaultChunkSize: 512,
      defaultOverlap: 64,
    },
  });

  useEffect(() => {
    if (projectQuery.data) {
      reset({
        name: projectQuery.data.name,
        description: projectQuery.data.description,
        color: projectQuery.data.color,
        icon: projectQuery.data.icon,
        defaultChunkSize: projectQuery.data.defaultChunkSize,
        defaultOverlap: projectQuery.data.defaultOverlap,
      });
    }
  }, [projectQuery.data, reset]);

  const updateProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectService.update(projectId, values),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries();
      showToast(`Saved settings for "${updated.name}"`, 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectService.remove(projectId),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast('Project deleted from demo workspace', 'info');
      navigate('/projects');
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: string) => documentService.remove(docId),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast(`Deleted "${deletingDoc?.filename ?? ''}"`, 'info');
      setDeletingDoc(null);
    },
  });

  const handleReprocess = async (doc: DocumentRecord) => {
    setReprocessingId(doc.id);
    try {
      const updated = await documentService.reprocess(doc.id);
      void queryClient.invalidateQueries();
      showToast(`"${updated.filename}" indexed (${updated.chunkCount} chunks)`, 'success');
    } finally {
      setReprocessingId(null);
    }
  };

  const handleTabChange = (nextTab: ProjectTabKey) => {
    setActiveTab(nextTab);
    if (nextTab === 'documents') {
      navigate(`/projects/${projectId}/documents`, { replace: true });
    } else if (nextTab === 'assistant') {
      navigate(`/projects/${projectId}/assistant`, { replace: true });
    } else if (nextTab === 'settings') {
      navigate(`/projects/${projectId}/settings`, { replace: true });
    } else {
      navigate(`/projects/${projectId}`, { replace: true });
    }
  };

  if (projectQuery.isLoading) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <ErrorState
        title="Project not found"
        message={
          projectQuery.error instanceof Error
            ? projectQuery.error.message
            : 'The requested project could not be loaded.'
        }
        onRetry={() => navigate('/projects')}
      />
    );
  }

  const project = projectQuery.data;
  const documents = docsQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];
  const activity = activityQuery.data ?? [];

  return (
    <Box>
      <PageHeader
        title={project.name}
        subtitle={project.description}
        badge={<StatusBadge status={project.processingStatus} />}
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<UploadCloud size={16} />}
              onClick={() => setUploadOpen(true)}
            >
              Upload Doc
            </Button>
            <Button
              variant="contained"
              startIcon={<Bot size={16} />}
              onClick={() => handleTabChange('assistant')}
            >
              Ask Assistant
            </Button>
          </>
        }
      />

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_e, next) => handleTabChange(next as ProjectTabKey)}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab value="overview" label="Overview" />
          <Tab value="documents" label={`Documents (${project.documentCount})`} />
          <Tab value="assistant" label="Assistant" />
          <Tab value="activity" label={`Activity (${activity.length})`} />
          <Tab value="settings" label="Settings" />
        </Tabs>
      </Box>

      {activeTab === 'overview' && (
        <Box>
          <Grid2 container spacing={2.5} sx={{ mb: 3 }}>
            <Grid2 size={{ xs: 12, sm: 4 }}>
              <StatCard
                title="Documents"
                value={project.documentCount}
                subtitle={`${project.indexedDocumentCount} indexed`}
                icon={<FileText size={20} />}
                accentColor={project.color}
                onClick={() => handleTabChange('documents')}
              />
            </Grid2>
            <Grid2 size={{ xs: 12, sm: 4 }}>
              <StatCard
                title="Indexed Chunks"
                value={project.chunkCount}
                subtitle={`Target size: ${project.defaultChunkSize} tokens`}
                icon={<Layers size={20} />}
                accentColor="#0891B2"
              />
            </Grid2>
            <Grid2 size={{ xs: 12, sm: 4 }}>
              <StatCard
                title="Conversations"
                value={conversations.length}
                subtitle={`Created ${formatDate(project.createdAt)}`}
                icon={<MessagesSquare size={20} />}
                accentColor="#8B5CF6"
                onClick={() => handleTabChange('assistant')}
              />
            </Grid2>
          </Grid2>

          <Grid2 container spacing={2.5}>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Typography variant="h5">Project Documents</Typography>
                    <Button size="small" onClick={() => handleTabChange('documents')}>
                      Manage all
                    </Button>
                  </Stack>
                  {documents.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No documents uploaded yet in this project.
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {documents.slice(0, 5).map((doc) => (
                        <ListItemButton
                          key={doc.id}
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          sx={{ borderRadius: 1.5 }}
                        >
                          <ListItemText
                            primary={doc.filename}
                            secondary={`${doc.chunkCount} chunks • ${formatRelativeTime(doc.updatedAt)}`}
                            primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                            secondaryTypographyProps={{ variant: 'caption' }}
                          />
                          <StatusBadge status={doc.status} />
                        </ListItemButton>
                      ))}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid2>

            <Grid2 size={{ xs: 12, md: 6 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Typography variant="h5">Recent Activity</Typography>
                    <Button size="small" onClick={() => handleTabChange('activity')}>
                      View timeline
                    </Button>
                  </Stack>
                  <ActivityTimeline events={activity} maxItems={4} />
                </CardContent>
              </Card>
            </Grid2>
          </Grid2>
        </Box>
      )}

      {activeTab === 'documents' && (
        <Box>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ mb: 2.5 }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <SearchBar
                value={docSearch}
                onChange={setDocSearch}
                placeholder="Search documents in this project..."
              />
            </Box>
            <TextField
              select
              size="small"
              label="Type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentFileType | 'all')}
              sx={{ minWidth: 120 }}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="pdf">PDF</MenuItem>
              <MenuItem value="md">MD</MenuItem>
              <MenuItem value="txt">TXT</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="Status"
              value={docStatus}
              onChange={(e) => setDocStatus(e.target.value as DocumentStatus | 'all')}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="Indexed">Indexed</MenuItem>
              <MenuItem value="Processing">Processing</MenuItem>
              <MenuItem value="Uploaded">Uploaded</MenuItem>
              <MenuItem value="Failed">Failed</MenuItem>
            </TextField>
          </Stack>

          {documents.length === 0 ? (
            <EmptyState
              icon={<FileText size={26} />}
              title="No documents in this project yet"
              description="Upload PDFs, Markdown, or text files scoped directly to this project."
              actionLabel="Upload Document"
              onAction={() => setUploadOpen(true)}
            />
          ) : (
            <DocumentTable
              documents={documents}
              projects={allProjectsQuery.data ?? [project]}
              showProjectColumn={false}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={(field) => {
                if (sortBy === field) {
                  setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                } else {
                  setSortBy(field);
                  setSortOrder(field === 'filename' ? 'asc' : 'desc');
                }
              }}
              onView={(doc) => navigate(`/documents/${doc.id}`)}
              onReprocess={handleReprocess}
              onDelete={(doc) => setDeletingDoc(doc)}
              reprocessingId={reprocessingId}
            />
          )}
        </Box>
      )}

      {activeTab === 'assistant' && (
        <AssistantWorkspace lockedProjectId={project.id} compactHeader />
      )}

      {activeTab === 'activity' && (
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h5" gutterBottom>
              Project Activity Log
            </Typography>
            <Divider sx={{ mb: 2.5 }} />
            <ActivityTimeline events={activity} />
          </CardContent>
        </Card>
      )}

      {activeTab === 'settings' && (
        <Stack spacing={3} sx={{ maxWidth: 720 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h5" gutterBottom>
                Project Settings
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
                {API_CONFIG.useMockServices
                  ? 'Update workspace metadata and chunking defaults in local Phase 1 state.'
                  : 'Update project metadata and chunking defaults persisted in MongoDB.'}
              </Typography>

              <Box
                component="form"
                onSubmit={handleSubmit((values) => updateProjectMutation.mutate(values))}
                noValidate
              >
                <Stack spacing={2.25}>
                  <Controller
                    name="name"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        label="Project Name"
                        fullWidth
                        error={Boolean(errors.name)}
                        helperText={errors.name?.message}
                      />
                    )}
                  />
                  <Controller
                    name="description"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        label="Description"
                        fullWidth
                        multiline
                        minRows={3}
                        error={Boolean(errors.description)}
                        helperText={errors.description?.message}
                      />
                    )}
                  />
                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 6 }}>
                      <Controller
                        name="defaultChunkSize"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            type="number"
                            label="Default Chunk Size"
                            fullWidth
                            error={Boolean(errors.defaultChunkSize)}
                            helperText={errors.defaultChunkSize?.message}
                          />
                        )}
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 6 }}>
                      <Controller
                        name="defaultOverlap"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            type="number"
                            label="Chunk Overlap"
                            fullWidth
                            error={Boolean(errors.defaultOverlap)}
                            helperText={errors.defaultOverlap?.message}
                          />
                        )}
                      />
                    </Grid2>
                  </Grid2>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="submit"
                      variant="contained"
                      startIcon={<Save size={16} />}
                      disabled={updateProjectMutation.isPending}
                    >
                      {updateProjectMutation.isPending ? 'Saving...' : 'Save Project Settings'}
                    </Button>
                  </Box>
                </Stack>
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderColor: 'error.main' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h5" color="error.main" gutterBottom>
                Danger Zone
              </Typography>
              <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>
                Deleting this project removes all demo documents, chunks, and conversations
                associated with it.
              </Alert>
              <Button
                variant="outlined"
                color="error"
                startIcon={<Trash2 size={16} />}
                onClick={() => setDeleteProjectOpen(true)}
              >
                Delete Project
              </Button>
            </CardContent>
          </Card>
        </Stack>
      )}

      <UploadDropzone
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        projects={allProjectsQuery.data ?? [project]}
        defaultProjectId={project.id}
        onUploadComplete={(doc) => {
          void queryClient.invalidateQueries();
          showToast(`Processed "${doc.filename}" (${doc.status})`, doc.status === 'Failed' ? 'warning' : 'success');
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingDoc)}
        title="Delete Document?"
        description={`Delete "${deletingDoc?.filename ?? ''}" from ${project.name}?`}
        confirmLabel="Delete"
        loading={deleteDocMutation.isPending}
        onClose={() => setDeletingDoc(null)}
        onConfirm={() => {
          if (deletingDoc) deleteDocMutation.mutate(deletingDoc.id);
        }}
      />

      <ConfirmDialog
        open={deleteProjectOpen}
        title="Delete Project?"
        description={`Delete "${project.name}" and all of its demo data permanently?`}
        confirmLabel="Delete Project"
        loading={deleteProjectMutation.isPending}
        onClose={() => setDeleteProjectOpen(false)}
        onConfirm={() => deleteProjectMutation.mutate()}
      />
    </Box>
  );
}
