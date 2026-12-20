import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Grid2,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { Project, ProjectIconName } from '../../types';
import { FormDialog } from '../common/FormDialog';
import { projectSchema, type ProjectFormValues } from './projectFormSchema';
import { PROJECT_ICON_MAP } from './projectIcons';

const PROJECT_COLORS = [
  { label: 'Deep Cyan', value: '#0E7490' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Sky Blue', value: '#0284C7' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Rose', value: '#E11D48' },
  { label: 'Violet', value: '#7C3AED' },
];

const PROJECT_ICONS: ProjectIconName[] = [
  'layers',
  'shield',
  'cpu',
  'palette',
  'terminal',
  'database',
  'book',
  'rocket',
];

interface ProjectFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
  initialProject?: Project | null;
  loading?: boolean;
}

export function ProjectFormDialog({
  open,
  onClose,
  onSubmit,
  initialProject,
  loading = false,
}: ProjectFormDialogProps) {
  const isEdit = Boolean(initialProject);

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
    if (open) {
      reset({
        name: initialProject?.name ?? '',
        description: initialProject?.description ?? '',
        color: initialProject?.color ?? '#0E7490',
        icon: initialProject?.icon ?? 'layers',
        defaultChunkSize: initialProject?.defaultChunkSize ?? 512,
        defaultOverlap: initialProject?.defaultOverlap ?? 64,
      });
    }
  }, [open, initialProject, reset]);

  const formId = 'project-form-dialog';

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Project' : 'Create New Project'}
      subtitle="Projects isolate documentation, indexed chunks, and AI conversation history."
      actions={
        <>
          <Button onClick={onClose} color="inherit" disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="contained" disabled={loading}>
            {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Project'}
          </Button>
        </>
      }
    >
      <Box component="form" id={formId} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2.25}>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Project Name"
                placeholder="e.g., Auth Service API"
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
                placeholder="Describe what architecture, APIs, or runbooks this project indexes..."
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
                    {PROJECT_COLORS.map((c) => (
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
                  <TextField {...field} select label="Project Icon" fullWidth>
                    {PROJECT_ICONS.map((iconName) => {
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
            <Grid2 size={{ xs: 6 }}>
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
                    helperText={errors.defaultChunkSize?.message ?? 'Recommended: 512'}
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
                    label="Chunk Overlap (tokens)"
                    fullWidth
                    error={Boolean(errors.defaultOverlap)}
                    helperText={errors.defaultOverlap?.message ?? 'Recommended: 64'}
                  />
                )}
              />
            </Grid2>
          </Grid2>
        </Stack>
      </Box>
    </FormDialog>
  );
}
