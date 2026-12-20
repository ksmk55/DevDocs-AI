import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  FormControlLabel,
  Grid2,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Moon, RotateCcw, Save, Shield, Sparkles, Sun, UserCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { StatusBadge } from '../components/common/StatusBadge';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { API_CONFIG, apiClient } from '../services/apiClient';
import { projectService } from '../services/projectService';
import { settingsService } from '../services/settingsService';
import type { AppSettings, ThemeMode } from '../types';
import { formatDate } from '../utils/formatters';
import { queryKeys } from '../utils/queryKeys';

export type SettingsTab = 'profile' | 'preferences';

interface BackendHealthSnapshot {
  status: string;
  database: string;
  vectorMode: string;
  aiProvider: string;
  embeddingModel: string;
  embeddingDimension: number;
}

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Display name must be at least 2 characters.'),
  title: z.string().trim().min(2, 'Job title must be at least 2 characters.'),
  company: z.string().trim().min(2, 'Organization name must be at least 2 characters.'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface SettingsPageProps {
  initialTab?: SettingsTab;
}

export function SettingsPage({ initialTab = 'preferences' }: SettingsPageProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, updateProfile } = useAuth();
  const { mode, setMode } = useThemeMode();
  const { showToast } = useToast();

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => settingsService.fetchSettings(),
  });

  const healthQuery = useQuery({
    queryKey: ['system', 'health'],
    queryFn: () => apiClient.get<BackendHealthSnapshot>('/health'),
    enabled: !API_CONFIG.useMockServices,
    staleTime: 30_000,
  });

  const settings: AppSettings = settingsQuery.data ?? settingsService.getSettings();
  const projects = projectsQuery.data ?? [];

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      title: user?.title ?? '',
      company: user?.company ?? '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name,
        title: user.title,
        company: user.company,
      });
    }
  }, [user, reset]);

  const updateSettingsMutation = useMutation({
    mutationFn: (partial: Partial<AppSettings>) => settingsService.updateSettings(partial),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      showToast(
        API_CONFIG.useMockServices ? 'Preferences saved to local demo state' : 'Preferences saved',
        'success'
      );
    },
  });

  const resetDemoMutation = useMutation({
    mutationFn: () => settingsService.resetDemoWorkspace(),
    onSuccess: () => {
      setResetOpen(false);
      void queryClient.invalidateQueries();
      showToast('Demo workspace restored to initial sample data', 'info');
    },
  });

  const handleSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateProfile(values);
      showToast('Demo profile updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile', 'error');
    }
  };

  const handleTabChange = (nextTab: SettingsTab) => {
    setTab(nextTab);
    navigate(nextTab === 'profile' ? '/settings/profile' : '/settings/preferences', {
      replace: true,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Settings"
        subtitle="Manage your profile, appearance preferences, notifications, and AI provider configuration."
        badge={
          <StatusBadge
            status={API_CONFIG.useMockServices ? 'demo' : 'success'}
            label={API_CONFIG.useMockServices ? 'Demo Mode' : 'MongoDB Persisted'}
          />
        }
      />

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tab} onChange={(_e, next) => handleTabChange(next as SettingsTab)}>
          <Tab value="profile" label="Profile" />
          <Tab value="preferences" label="Preferences & Providers" />
        </Tabs>
      </Box>

      {tab === 'profile' && (
        <Grid2 container spacing={3}>
          <Grid2 size={{ xs: 12, md: 4 }}>
            <Card>
              <CardContent sx={{ p: 3, textAlign: 'center' }}>
                <Avatar
                  sx={{
                    width: 68,
                    height: 68,
                    mx: 'auto',
                    mb: 1.75,
                    bgcolor: 'primary.main',
                    fontSize: '1.35rem',
                    fontWeight: 700,
                  }}
                >
                  {user?.avatarInitials ?? 'AM'}
                </Avatar>
                <Typography variant="h4">{user?.name ?? 'Alex Mercer'}</Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {user?.title ?? 'Senior Backend Architect'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                  {user?.email}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" color="text.secondary">
                    Account Mode
                  </Typography>
                  <Typography variant="caption" fontWeight={700}>
                    {API_CONFIG.useMockServices ? 'Phase 1 Demo' : 'Standard Account'}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.75 }}>
                  <Typography variant="caption" color="text.secondary">
                    {API_CONFIG.useMockServices ? 'Joined Demo' : 'Member Since'}
                  </Typography>
                  <Typography variant="caption" fontWeight={600}>
                    {user ? formatDate(user.createdAt) : '—'}
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 8 }}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                  <UserCircle2 size={18} />
                  <Typography variant="h5">Profile Details</Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
                  {API_CONFIG.useMockServices
                    ? 'Changes persist in local demo state. Password updates and server sessions are enabled in Phase 2.'
                    : 'Profile changes persist to your MongoDB user record.'}
                </Typography>

                <Box component="form" onSubmit={handleSubmit(handleSaveProfile)} noValidate>
                  <Stack spacing={2.25}>
                    <Controller
                      name="name"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Display Name"
                          fullWidth
                          error={Boolean(errors.name)}
                          helperText={errors.name?.message}
                        />
                      )}
                    />
                    <TextField
                      label="Email Address"
                      value={user?.email ?? ''}
                      disabled
                      fullWidth
                      helperText="Account email cannot be changed from profile settings"
                    />
                    <Controller
                      name="title"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Role / Job Title"
                          fullWidth
                          error={Boolean(errors.title)}
                          helperText={errors.title?.message}
                        />
                      )}
                    />
                    <Controller
                      name="company"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Organization"
                          fullWidth
                          error={Boolean(errors.company)}
                          helperText={errors.company?.message}
                        />
                      )}
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        type="submit"
                        variant="contained"
                        startIcon={<Save size={16} />}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Saving...' : 'Save Profile'}
                      </Button>
                    </Box>
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </Grid2>
        </Grid2>
      )}

      {tab === 'preferences' && (
        <Grid2 container spacing={3}>
          {/* Appearance & Default Project */}
          <Grid2 size={{ xs: 12, lg: 6 }}>
            <Stack spacing={3}>
              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h5" gutterBottom>
                    Appearance
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                    Choose your preferred color theme. Preference persists across browser reloads.
                  </Typography>

                  <ToggleButtonGroup
                    exclusive
                    value={mode}
                    onChange={(_e, next) => {
                      if (next) setMode(next as ThemeMode);
                    }}
                    fullWidth
                  >
                    <ToggleButton value="light">
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Sun size={16} />
                        <span>Light Mode</span>
                      </Stack>
                    </ToggleButton>
                    <ToggleButton value="dark">
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Moon size={16} />
                        <span>Dark Mode</span>
                      </Stack>
                    </ToggleButton>
                  </ToggleButtonGroup>
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h5" gutterBottom>
                    Default Project & Assistant Behavior
                  </Typography>
                  <Stack spacing={2} sx={{ mt: 2 }}>
                    <TextField
                      select
                      size="small"
                      label="Default Assistant Project"
                      value={
                        projects.some((p) => p.id === settings.defaultProjectId)
                          ? settings.defaultProjectId
                          : ''
                      }
                      onChange={(e) =>
                        updateSettingsMutation.mutate({ defaultProjectId: e.target.value })
                      }
                      fullWidth
                    >
                      {projects.map((p) => (
                        <MenuItem key={p.id} value={p.id}>
                          {p.name}
                        </MenuItem>
                      ))}
                    </TextField>

                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.assistant.showRelevanceScores}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              assistant: {
                                ...settings.assistant,
                                showRelevanceScores: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Show citation relevance percentages"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.assistant.autoOpenFirstCitation}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              assistant: {
                                ...settings.assistant,
                                autoOpenFirstCitation: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Auto-open first citation drawer on new answers"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.assistant.codeBlockWrap}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              assistant: {
                                ...settings.assistant,
                                codeBlockWrap: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Wrap long lines inside syntax-highlighted code blocks"
                    />
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h5" gutterBottom>
                    Notification Preferences
                  </Typography>
                  <Stack spacing={1}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.notifications.processingComplete}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              notifications: {
                                ...settings.notifications,
                                processingComplete: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Notify when document indexing finishes"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.notifications.processingFailed}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              notifications: {
                                ...settings.notifications,
                                processingFailed: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Notify when document parsing fails"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.notifications.querySuggestions}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              notifications: {
                                ...settings.notifications,
                                querySuggestions: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Show follow-up question suggestions in chat"
                    />
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          </Grid2>

          {/* AI Provider Info + Data & Privacy */}
          <Grid2 size={{ xs: 12, lg: 6 }}>
            <Stack spacing={3}>
              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Sparkles size={18} />
                      <Typography variant="h5">AI Provider Architecture</Typography>
                    </Stack>
                    <StatusBadge
                      status={API_CONFIG.useMockServices ? 'phase2' : 'success'}
                      label={API_CONFIG.useMockServices ? 'Server-Side in Phase 2' : 'Active Backend'}
                    />
                  </Stack>

                  <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
                    {API_CONFIG.useMockServices
                      ? 'No API keys are stored, requested, or exposed in the browser during Phase 1. All LLM provider calls and secret keys will run exclusively on the Node.js backend in Phase 2.'
                      : 'All AI provider keys (Google Gemini / OpenAI) stay strictly on the server and are never exposed to the browser.'}
                  </Alert>

                  <Stack spacing={1.25}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">
                        Primary AI Provider
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {API_CONFIG.useMockServices
                          ? 'Google Gemini API'
                          : healthQuery.data?.aiProvider ?? 'Google Gemini API'}
                      </Typography>
                    </Stack>
                    {!API_CONFIG.useMockServices && healthQuery.data && (
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" color="text.secondary">
                          Embedding Model
                        </Typography>
                        <Typography variant="body2" fontWeight={600}>
                          {`${healthQuery.data.embeddingModel} (${healthQuery.data.embeddingDimension}d)`}
                        </Typography>
                      </Stack>
                    )}
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">
                        Optional Fallback Provider
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        OpenAI Abstraction
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">
                        Database & Vector Store
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {API_CONFIG.useMockServices
                          ? 'MongoDB + Atlas Vector Search (Phase 2)'
                          : `MongoDB (${healthQuery.data?.database ?? 'connected'})`}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">
                        Current Retrieval Mode
                      </Typography>
                      <Typography variant="body2" fontWeight={600} color="primary.main">
                        {API_CONFIG.useMockServices
                          ? 'Local Demo Text Matching'
                          : healthQuery.data?.vectorMode === 'atlas_vector_search'
                          ? 'MongoDB Atlas Vector Search + Hybrid RAG'
                          : 'MongoDB Cosine Similarity + Hybrid RAG'}
                      </Typography>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                    <Shield size={18} />
                    <Typography variant="h5">Data & Privacy</Typography>
                  </Stack>

                  <Stack spacing={1} sx={{ mb: 2.5 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.privacy.retainLocalHistory}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              privacy: {
                                ...settings.privacy,
                                retainLocalHistory: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Persist demo state in browser localStorage"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={settings.privacy.maskSensitivePatterns}
                          onChange={(e) =>
                            updateSettingsMutation.mutate({
                              privacy: {
                                ...settings.privacy,
                                maskSensitivePatterns: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="Enable credential & secret redaction preview policy"
                    />
                  </Stack>

                  {API_CONFIG.useMockServices && (
                    <>
                      <Divider sx={{ my: 2 }} />
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Reset Demo Workspace
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                        Restore all sample projects, documents, chunks, and conversations back to their
                        initial state.
                      </Typography>
                      <Button
                        variant="outlined"
                        color="warning"
                        startIcon={<RotateCcw size={15} />}
                        onClick={() => setResetOpen(true)}
                      >
                        Reset Demo State
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </Stack>
          </Grid2>
        </Grid2>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset Demo Workspace?"
        description="This reverts any demo projects, uploaded files, and conversations you modified back to the default sample dataset."
        confirmLabel="Reset Demo Data"
        confirmColor="warning"
        loading={resetDemoMutation.isPending}
        onClose={() => setResetOpen(false)}
        onConfirm={() => resetDemoMutation.mutate()}
      />
    </Box>
  );
}
