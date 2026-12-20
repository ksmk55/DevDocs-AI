import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid2,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  GitBranch,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState } from '../components/common/EmptyState';
import { StatusBadge } from '../components/common/StatusBadge';
import { PageHeader } from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { githubService } from '../services/githubService';
import { projectService } from '../services/projectService';
import { formatRelativeTime } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

const githubSchema = z.object({
  projectId: z.string().min(1, 'Select a target project.'),
  repoUrl: z
    .string()
    .trim()
    .refine(
      (val) => githubService.validateRepositoryUrl(val).valid,
      'Enter a valid GitHub URL (e.g., https://github.com/owner/repository).'
    ),
  branch: z.string().trim().min(1, 'Branch name is required.'),
  visibility: z.enum(['public', 'private']),
});

type GitHubFormValues = z.infer<typeof githubSchema>;

export function GitHubPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const reposQuery = useQuery({
    queryKey: queryKeys.githubRepos,
    queryFn: () => githubService.list(),
  });

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const repos = reposQuery.data ?? [];
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<GitHubFormValues>({
    resolver: zodResolver(githubSchema),
    defaultValues: {
      projectId: projects[0]?.id ?? 'proj-devdocs-api',
      repoUrl: '',
      branch: 'main',
      visibility: 'public',
    },
  });

  useEffect(() => {
    if (projects.length === 0) return;
    const currentProjectId = getValues('projectId');
    if (!projects.some((p) => p.id === currentProjectId)) {
      setValue('projectId', projects[0].id);
    }
  }, [projects, getValues, setValue]);

  const savePreviewMutation = useMutation({
    mutationFn: (values: GitHubFormValues) => githubService.saveDemoConnection(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries();
      reset({ projectId: created.projectId, repoUrl: '', branch: 'main', visibility: 'public' });
      showToast(
        `Saved preview for ${created.owner}/${created.name}. Live synchronization activates in Phase 2.`,
        'info'
      );
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Validation failed', 'error'),
  });

  const syncMutation = useMutation({
    mutationFn: (projectId: string) => githubService.syncRepository(projectId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries();
      showToast(`Queued ${res.queuedFiles} repository document(s) for indexing`, 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'GitHub sync failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => githubService.removeDemoConnection(id),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast('Removed demo repository connection', 'info');
    },
  });

  return (
    <Box>
      <PageHeader
        title="GitHub Repositories"
        subtitle={
          API_CONFIG.useMockServices
            ? 'Preview repository ingestion workflows and safety filters. Live OAuth and synchronization launch in Phase 2.'
            : 'Connect repositories and sync Markdown/text documentation securely into project workspaces.'
        }
        badge={
          <StatusBadge
            status={API_CONFIG.useMockServices ? 'phase2' : 'success'}
            label={API_CONFIG.useMockServices ? 'Sync Coming in Phase 2' : 'Live Repo Ingestion'}
          />
        }
      />

      {API_CONFIG.useMockServices && (
        <Alert severity="warning" variant="outlined" sx={{ mb: 3 }}>
          <strong>Phase 1 Preview Only:</strong> You can validate repository URLs and preview
          workspace bindings here, while actual repository cloning, OAuth token handling, and file
          synchronization are disabled until Phase 2.
        </Alert>
      )}

      <Grid2 container spacing={3}>
        <Grid2 size={{ xs: 12, lg: 5 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Typography variant="h5">Connect Repository (Preview)</Typography>
                <StatusBadge status="phase2" />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
                Validate a GitHub repository URL and bind it to a DevDocs project. Private
                repositories will require secure OAuth in Phase 2 — never raw credentials.
              </Typography>

              <Box
                component="form"
                onSubmit={handleSubmit((values) => savePreviewMutation.mutate(values))}
                noValidate
              >
                <Stack spacing={2}>
                  <Controller
                    name="projectId"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        value={projects.some((p) => p.id === field.value) ? field.value : ''}
                        select
                        label="Target Project"
                        fullWidth
                        error={Boolean(errors.projectId)}
                        helperText={errors.projectId?.message}
                      >
                        {projects.map((p) => (
                          <MenuItem key={p.id} value={p.id}>
                            {p.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />

                  <Controller
                    name="repoUrl"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        label="GitHub Repository URL"
                        placeholder="https://github.com/vercel/ai"
                        fullWidth
                        required
                        error={Boolean(errors.repoUrl)}
                        helperText={
                          errors.repoUrl?.message ?? 'Format: https://github.com/owner/repository'
                        }
                      />
                    )}
                  />

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 6 }}>
                      <Controller
                        name="branch"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            label="Branch"
                            fullWidth
                            error={Boolean(errors.branch)}
                            helperText={errors.branch?.message}
                          />
                        )}
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 6 }}>
                      <Controller
                        name="visibility"
                        control={control}
                        render={({ field }) => (
                          <TextField {...field} select label="Access Scope" fullWidth>
                            <MenuItem value="public">Public Repository</MenuItem>
                            <MenuItem value="private">Private (OAuth Phase 2)</MenuItem>
                          </TextField>
                        )}
                      />
                    </Grid2>
                  </Grid2>

                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<GitBranch size={16} />}
                    disabled={savePreviewMutation.isPending}
                  >
                    {savePreviewMutation.isPending
                      ? 'Validating...'
                      : 'Validate & Add Preview Card'}
                  </Button>
                </Stack>
              </Box>

              <Divider sx={{ my: 2.5 }} />

              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <ShieldCheck size={16} color="#10B981" />
                  <Typography variant="subtitle2" fontWeight={700}>
                    Phase 2 Ingestion Safeguards
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  • Automatically ignores <code>node_modules</code>, <code>dist</code>,{' '}
                  <code>.git</code>, and binary assets.
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  • Strictly excludes <code>.env*</code>, private keys, and secrets before chunking.
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  • Enforces file count & byte limits plus GitHub API rate-limit backoff.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 7 }}>
          <Typography variant="h5" gutterBottom>
            Demo Repository Bindings ({repos.length})
          </Typography>
          {repos.length === 0 ? (
            <EmptyState
              icon={<GitBranch size={26} />}
              title="No demo repositories configured"
              description="Validate a GitHub repository URL on the left to preview how repositories map to projects."
            />
          ) : (
            <Stack spacing={2}>
              {repos.map((repo) => {
                const project = projectMap.get(repo.projectId);
                return (
                  <Card key={repo.id}>
                    <CardContent sx={{ p: 2.5 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        spacing={1.5}
                        sx={{ mb: 1.5 }}
                      >
                        <Stack direction="row" alignItems="center" spacing={1.25}>
                          <GitBranch size={18} />
                          <Box>
                            <Typography variant="h5">
                              {repo.owner}/{repo.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {repo.repoUrl} • Branch: <code>{repo.branch}</code>
                            </Typography>
                          </Box>
                        </Stack>

                        <Stack direction="row" spacing={1} alignItems="center">
                          {repo.visibility === 'private' && (
                            <Chip
                              size="small"
                              icon={<Lock size={12} />}
                              label="Private (OAuth Phase 2)"
                              variant="outlined"
                            />
                          )}
                          <StatusBadge status="phase2" />
                        </Stack>
                      </Stack>

                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                        <Chip
                          size="small"
                          label={`Project: ${project?.name ?? repo.projectId}`}
                          sx={{
                            borderLeft: project ? `3px solid ${project.color}` : undefined,
                          }}
                        />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`~${repo.estimatedDocsCount} eligible doc files`}
                        />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`Checked ${formatRelativeTime(repo.lastCheckedAt)}`}
                        />
                      </Stack>

                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                        Ignored patterns:{' '}
                        {repo.ignoredPatterns.map((pat) => (
                          <code key={pat} style={{ marginRight: 8 }}>
                            {pat}
                          </code>
                        ))}
                      </Typography>

                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Tooltip
                          title={
                            API_CONFIG.useMockServices
                              ? 'Live repository sync activates in Phase 2'
                              : 'Fetch repository files and queue for vector indexing'
                          }
                        >
                          <span>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<RefreshCw size={14} />}
                              disabled={API_CONFIG.useMockServices || syncMutation.isPending}
                              onClick={() => syncMutation.mutate(repo.projectId)}
                            >
                              {API_CONFIG.useMockServices
                                ? 'Sync Repo (Phase 2)'
                                : syncMutation.isPending
                                ? 'Syncing...'
                                : 'Sync Repository'}
                            </Button>
                          </span>
                        </Tooltip>
                        <Button
                          size="small"
                          color="error"
                          variant="text"
                          startIcon={<Trash2 size={14} />}
                          onClick={() => deleteMutation.mutate(repo.id)}
                        >
                          Remove
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Grid2>
      </Grid2>
    </Box>
  );
}
