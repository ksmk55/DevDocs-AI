import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid2,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FolderPlus } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { projectSchema, type ProjectFormValues } from '../components/projects/projectFormSchema';
import { PROJECT_ICON_MAP } from '../components/projects/projectIcons';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import type { ProjectIconName } from '../types';

const COLORS = [
  { label: 'Deep Cyan', value: '#0E7490' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Sky Blue', value: '#0284C7' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Rose', value: '#E11D48' },
  { label: 'Violet', value: '#7C3AED' },
];

const ICONS: ProjectIconName[] = [
  'layers',
  'shield',
  'cpu',
  'palette',
  'terminal',
  'database',
  'book',
  'rocket',
];

export function ProjectNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const {
    control,
    handleSubmit,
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

  const createMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectService.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries();
      showToast(`Created project "${created.name}"`, 'success');
      navigate(`/projects/${created.id}`);
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Unable to create project', 'error');
    },
  });

  return (
    <Box>
      <PageHeader
        title="Create New Project"
        subtitle="Configure a dedicated documentation workspace for indexing files and scoping AI conversations."
        actions={
          <Button
            variant="outlined"
            startIcon={<ArrowLeft size={16} />}
            onClick={() => navigate('/projects')}
          >
            Back to Projects
          </Button>
        }
      />

      <Card sx={{ maxWidth: 720 }}>
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Box
            component="form"
            onSubmit={handleSubmit((values) => createMutation.mutate(values))}
            noValidate
          >
            <Stack spacing={2.5}>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Project Name"
                    placeholder="e.g., Billing Microservice Docs"
                    fullWidth
                    required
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
                    placeholder="Outline the repositories, APIs, or technical guides contained in this workspace..."
                    fullWidth
                    multiline
                    minRows={3}
                    required
                    error={Boolean(errors.description)}
                    helperText={errors.description?.message}
                  />
                )}
              />

              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="color"
                    control={control}
                    render={({ field }) => (
                      <TextField {...field} select label="Accent Color" fullWidth>
                        {COLORS.map((c) => (
                          <MenuItem key={c.value} value={c.value}>
                            <Stack direction="row" alignItems="center" spacing={1.25}>
                              <Box
                                sx={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: '50%',
                                  backgroundColor: c.value,
                                }}
                              />
                              <span>{c.label}</span>
                            </Stack>
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="icon"
                    control={control}
                    render={({ field }) => (
                      <TextField {...field} select label="Workspace Icon" fullWidth>
                        {ICONS.map((iconName) => {
                          const IconComp = PROJECT_ICON_MAP[iconName];
                          return (
                            <MenuItem key={iconName} value={iconName}>
                              <Stack direction="row" alignItems="center" spacing={1.25}>
                                <IconComp size={15} />
                                <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                                  {iconName}
                                </Typography>
                              </Stack>
                            </MenuItem>
                          );
                        })}
                      </TextField>
                    )}
                  />
                </Grid2>
              </Grid2>

              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="defaultChunkSize"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        type="number"
                        label="Default Chunk Size (tokens)"
                        fullWidth
                        error={Boolean(errors.defaultChunkSize)}
                        helperText={errors.defaultChunkSize?.message ?? 'Recommended: 512 tokens'}
                      />
                    )}
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="defaultOverlap"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        type="number"
                        label="Chunk Overlap (tokens)"
                        fullWidth
                        error={Boolean(errors.defaultOverlap)}
                        helperText={errors.defaultOverlap?.message ?? 'Recommended: 64 tokens'}
                      />
                    )}
                  />
                </Grid2>
              </Grid2>

              <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
                <Button color="inherit" onClick={() => navigate('/projects')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<FolderPlus size={16} />}
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Project'}
                </Button>
              </Stack>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
