import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Divider,
  Grid2,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bot,
  FileText,
  FolderKanban,
  FolderPlus,
  Layers,
  MessagesSquare,
  Search,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActivityTimeline } from '../components/common/ActivityTimeline';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { UploadDropzone } from '../components/documents/UploadDropzone';
import { PageHeader } from '../components/layout/PageHeader';
import type { ProjectFormValues } from '../components/projects/projectFormSchema';
import { ProjectFormDialog } from '../components/projects/ProjectFormDialog';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { conversationService } from '../services/conversationService';
import { dashboardService } from '../services/dashboardService';
import { documentService } from '../services/documentService';
import { projectService } from '../services/projectService';
import { formatRelativeTime } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

export function DashboardPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => dashboardService.getDashboardData(),
  });

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list({ sortBy: 'updated' }),
  });

  const docsQuery = useQuery({
    queryKey: queryKeys.documents(),
    queryFn: () => documentService.list({ sortBy: 'uploadedAt', sortOrder: 'desc' }),
  });

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations(),
    queryFn: () => conversationService.list({ sortBy: 'updatedAt' }),
  });

  const activityQuery = useQuery({
    queryKey: queryKeys.activity(),
    queryFn: () => dashboardService.listActivity(),
  });

  const createProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectService.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries();
      setCreateProjectOpen(false);
      showToast(`Created project "${created.name}"`, 'success');
      navigate(`/projects/${created.id}`);
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to create project', 'error');
    },
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: (itemId: string) => dashboardService.toggleChecklistItem(itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });

  if (dashboardQuery.isError) {
    return (
      <ErrorState
        message={
          dashboardQuery.error instanceof Error
            ? dashboardQuery.error.message
            : 'Failed to load dashboard.'
        }
        onRetry={() => void dashboardQuery.refetch()}
      />
    );
  }

  const data = dashboardQuery.data;
  const projects = projectsQuery.data ?? [];
  const documents = docsQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];
  const activity = activityQuery.data ?? [];

  const checklistCompleted = data?.checklist.filter((c) => c.completed).length ?? 0;
  const checklistTotal = data?.checklist.length ?? 0;
  const checklistPct = checklistTotal ? Math.round((checklistCompleted / checklistTotal) * 100) : 0;

  const frequentProjects = data
    ? projects.filter((p) => data.frequentlyAccessedProjectIds.includes(p.id))
    : [];

  return (
    <Box>
      <PageHeader
        title="Workspace Overview"
        subtitle="Monitor indexed documentation, recent AI queries, and ingestion activity across your projects."
        badge={
          <StatusBadge
            status={API_CONFIG.useMockServices ? 'demo' : 'success'}
            label={API_CONFIG.useMockServices ? 'Phase 1 Demo Data' : 'MongoDB Connected'}
          />
        }
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<FolderPlus size={16} />}
              onClick={() => setCreateProjectOpen(true)}
            >
              Create Project
            </Button>
            <Button
              variant="outlined"
              startIcon={<UploadCloud size={16} />}
              onClick={() => setUploadOpen(true)}
            >
              Upload Document
            </Button>
            <Button
              variant="contained"
              startIcon={<Bot size={16} />}
              onClick={() => navigate('/assistant')}
            >
              Ask a Question
            </Button>
          </>
        }
      />

      {API_CONFIG.useMockServices && (
        <Alert severity="info" variant="outlined" sx={{ mb: 3 }}>
          Statistics, charts, and indexing queues below reflect local Phase 1 mock state — not live
          production telemetry.
        </Alert>
      )}

      {/* Summary Cards */}
      <Grid2 container spacing={2} sx={{ mb: 3 }}>
        <Grid2 size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }}>
          <StatCard
            title="Total Projects"
            value={data?.metrics.totalProjects ?? 0}
            subtitle="Active demo workspaces"
            icon={<FolderKanban size={20} />}
            accentColor="#0E7490"
            loading={dashboardQuery.isLoading}
            onClick={() => navigate('/projects')}
          />
        </Grid2>
        <Grid2 size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }}>
          <StatCard
            title="Indexed Documents"
            value={data?.metrics.indexedDocuments ?? 0}
            subtitle={`of ${data?.metrics.totalDocuments ?? 0} total files`}
            icon={<FileText size={20} />}
            accentColor="#059669"
            loading={dashboardQuery.isLoading}
            onClick={() => navigate('/documents')}
          />
        </Grid2>
        <Grid2 size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }}>
          <StatCard
            title="Indexed Chunks"
            value={data?.metrics.indexedChunks ?? 0}
            subtitle="Demo text segments"
            icon={<Layers size={20} />}
            accentColor="#0891B2"
            loading={dashboardQuery.isLoading}
            onClick={() => navigate('/search')}
          />
        </Grid2>
        <Grid2 size={{ xs: 12, sm: 6, md: 6, lg: 2.4 }}>
          <StatCard
            title="Conversations"
            value={data?.metrics.totalConversations ?? 0}
            subtitle="Saved Q&A threads"
            icon={<MessagesSquare size={20} />}
            accentColor="#7C3AED"
            loading={dashboardQuery.isLoading}
            onClick={() => navigate('/conversations')}
          />
        </Grid2>
        <Grid2 size={{ xs: 12, sm: 12, md: 6, lg: 2.4 }}>
          <StatCard
            title="Recent AI Queries"
            value={data?.metrics.recentAiQueries ?? 0}
            subtitle="Demo assistant prompts"
            icon={<Sparkles size={20} />}
            accentColor="#D97706"
            loading={dashboardQuery.isLoading}
            onClick={() => navigate('/assistant')}
          />
        </Grid2>
      </Grid2>

      {/* Quick Actions Strip */}
      <Card
        sx={{
          mb: 3,
          backgroundColor: 'background.paper',
          borderColor: 'divider',
        }}
      >
        <CardContent sx={{ py: 2, px: 2.5, '&:last-child': { pb: 2 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
            spacing={1.5}
          >
            <Box>
              <Typography variant="h6">Quick actions</Typography>
              <Typography variant="caption" color="text.secondary">
                Pick up where you left off
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="outlined"
                startIcon={<FolderPlus size={15} />}
                onClick={() => setCreateProjectOpen(true)}
              >
                Create Project
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<UploadCloud size={15} />}
                onClick={() => setUploadOpen(true)}
              >
                Upload Document
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Bot size={15} />}
                onClick={() => navigate('/assistant')}
              >
                Ask a Question
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Search size={15} />}
                onClick={() => navigate('/projects')}
              >
                Browse Projects
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Charts */}
      {dashboardQuery.isLoading ? (
        <LoadingSkeleton count={3} />
      ) : (
        <Grid2 container spacing={2.5} sx={{ mb: 3 }}>
          <Grid2 size={{ xs: 12, lg: 4 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h5" gutterBottom>
                  Documents Indexed Over Time
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                  {API_CONFIG.useMockServices
                    ? 'Demo cumulative growth across projects (simulated)'
                    : 'Cumulative documents and chunks indexed in MongoDB'}
                </Typography>
                <Box sx={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <AreaChart data={data?.documentsOverTime ?? []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <YAxis tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: theme.palette.background.paper,
                          borderColor: theme.palette.divider,
                          borderRadius: 8,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="chunks"
                        name="Chunks"
                        stroke={theme.palette.primary.main}
                        fill={alpha(theme.palette.primary.main, 0.16)}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="documents"
                        name="Documents"
                        stroke="#10B981"
                        fill={alpha('#10B981', 0.15)}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6, lg: 4 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h5" gutterBottom>
                  Project Activity
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                  Documents & demo conversations per project
                </Typography>
                <Box sx={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <BarChart data={data?.projectActivitySeries ?? []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                      <XAxis dataKey="project" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <YAxis tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: theme.palette.background.paper,
                          borderColor: theme.palette.divider,
                          borderRadius: 8,
                        }}
                      />
                      <Bar dataKey="documents" name="Documents" fill="#0E7490" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="queries" name="Queries" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6, lg: 4 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h5" gutterBottom>
                  Conversation Activity
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                  Demo queries & threads across the last 7 days
                </Typography>
                <Box sx={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <BarChart data={data?.conversationActivitySeries ?? []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <YAxis tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: theme.palette.background.paper,
                          borderColor: theme.palette.divider,
                          borderRadius: 8,
                        }}
                      />
                      <Bar dataKey="queries" name="AI Queries" fill="#7C3AED" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="conversations" name="Threads" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          </Grid2>
        </Grid2>
      )}

      {/* Middle Row: Getting Started Checklist + Frequently Accessed & Recent Projects */}
      <Grid2 container spacing={2.5} sx={{ mb: 3 }}>
        <Grid2 size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="h5">Getting-Started Checklist</Typography>
                <Chip
                  size="small"
                  label={`${checklistCompleted}/${checklistTotal}`}
                  color={checklistCompleted === checklistTotal ? 'success' : 'primary'}
                />
              </Stack>
              <LinearProgress
                variant="determinate"
                value={checklistPct}
                sx={{ height: 6, borderRadius: 3, mb: 2 }}
              />
              <List disablePadding>
                {(data?.checklist ?? []).map((item) => (
                  <ListItem
                    key={item.id}
                    disablePadding
                    secondaryAction={
                      <Button
                        size="small"
                        endIcon={<ArrowRight size={13} />}
                        onClick={() => navigate(item.route)}
                      >
                        {item.actionLabel}
                      </Button>
                    }
                    sx={{ py: 0.75, pr: 14 }}
                  >
                    <Checkbox
                      checked={item.completed}
                      onChange={() => toggleChecklistMutation.mutate(item.id)}
                      inputProps={{ 'aria-label': item.title }}
                      size="small"
                      sx={{ mr: 1 }}
                    />
                    <ListItemText
                      primary={item.title}
                      secondary={item.description}
                      primaryTypographyProps={{
                        variant: 'body2',
                        fontWeight: 600,
                        sx: {
                          textDecoration: item.completed ? 'line-through' : 'none',
                          color: item.completed ? 'text.secondary' : 'text.primary',
                        },
                      }}
                      secondaryTypographyProps={{ variant: 'caption' }}
                    />
                  </ListItem>
                ))}
                {data?.checklist.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    You’re all set. Your workspace is ready to use.
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Box>
                  <Typography variant="h5">Recent & Frequently Accessed Projects</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Jump directly into your highest-chunk or most recently updated repositories
                  </Typography>
                </Box>
                <Button size="small" onClick={() => navigate('/projects')}>
                  View all
                </Button>
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                {frequentProjects.map((fp) => (
                  <Chip
                    key={fp.id}
                    label={`${fp.name} (${fp.chunkCount} chunks)`}
                    size="small"
                    clickable
                    onClick={() => navigate(`/projects/${fp.id}`)}
                    sx={{
                      borderLeft: `3px solid ${fp.color}`,
                      fontWeight: 600,
                    }}
                  />
                ))}
              </Stack>

              <Divider sx={{ mb: 1 }} />

              <List disablePadding>
                {projects.slice(0, 4).map((project) => (
                  <ListItemButton
                    key={project.id}
                    onClick={() => navigate(`/projects/${project.id}`)}
                    sx={{ borderRadius: 1.5, px: 1.5 }}
                  >
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: project.color,
                        mr: 1.5,
                        flexShrink: 0,
                      }}
                    />
                    <ListItemText
                      primary={project.name}
                      secondary={`${project.documentCount} docs • ${project.chunkCount} chunks • Updated ${formatRelativeTime(project.recentActivityAt)}`}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                      secondaryTypographyProps={{ variant: 'caption' }}
                    />
                    <StatusBadge status={project.processingStatus} />
                  </ListItemButton>
                ))}
                {projects.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    Create a project to organize documentation and conversations.
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      {/* Bottom Row: Recent Documents, Recent Conversations, Processing Activity */}
      <Grid2 container spacing={2.5}>
        <Grid2 size={{ xs: 12, md: 6, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h5">Recently Uploaded Documents</Typography>
                <Button size="small" onClick={() => navigate('/documents')}>
                  All docs
                </Button>
              </Stack>
              <List disablePadding>
                {documents.slice(0, 5).map((doc) => (
                  <ListItemButton
                    key={doc.id}
                    onClick={() => navigate(`/documents/${doc.id}`)}
                    sx={{ borderRadius: 1.5, px: 1.25 }}
                  >
                    <ListItemText
                      primary={doc.filename}
                      secondary={`${doc.fileType.toUpperCase()} • ${formatRelativeTime(doc.uploadedAt)}`}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
                      secondaryTypographyProps={{ variant: 'caption' }}
                    />
                    <StatusBadge status={doc.status} />
                  </ListItemButton>
                ))}
                {documents.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    Your uploaded documents will appear here.
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, md: 6, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h5">Recent Conversations</Typography>
                <Button size="small" onClick={() => navigate('/conversations')}>
                  History
                </Button>
              </Stack>
              <List disablePadding>
                {conversations.slice(0, 4).map((conv) => (
                  <ListItemButton
                    key={conv.id}
                    onClick={() => navigate(`/conversations/${conv.id}`)}
                    sx={{ borderRadius: 1.5, px: 1.25, alignItems: 'flex-start' }}
                  >
                    <ListItemText
                      primary={conv.title}
                      secondary={`${conv.messageCount} messages • ${formatRelativeTime(conv.updatedAt)}`}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
                      secondaryTypographyProps={{ variant: 'caption' }}
                    />
                  </ListItemButton>
                ))}
                {conversations.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    Start an AI conversation to see it in your history.
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h5">Processing Activity</Typography>
                <Button size="small" onClick={() => navigate('/activity')}>
                  Full log
                </Button>
              </Stack>
              <ActivityTimeline events={activity} maxItems={4} />
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      <ProjectFormDialog
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onSubmit={async (values) => {
          await createProjectMutation.mutateAsync(values);
        }}
        loading={createProjectMutation.isPending}
      />

      <UploadDropzone
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        projects={projects}
        onUploadComplete={(doc) => {
          void queryClient.invalidateQueries();
          showToast(`Processed "${doc.filename}" (${doc.status})`, doc.status === 'Failed' ? 'warning' : 'success');
        }}
      />
    </Box>
  );
}
