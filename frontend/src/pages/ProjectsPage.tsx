import {
  Box,
  Button,
  Grid2,
  MenuItem,
  Pagination,
  TextField,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, FolderPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { PageHeader } from '../components/layout/PageHeader';
import { ProjectCard } from '../components/projects/ProjectCard';
import type { ProjectFormValues } from '../components/projects/projectFormSchema';
import { ProjectFormDialog } from '../components/projects/ProjectFormDialog';
import { useToast } from '../context/ToastContext';
import { API_CONFIG } from '../services/apiClient';
import { projectService } from '../services/projectService';
import type { Project, ProjectProcessingStatus } from '../types';
import { queryKeys } from '../utils/queryKeys';

const PAGE_SIZE = 6;

export function ProjectsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectProcessingStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'documents' | 'chunks'>('updated');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const queryParams = { search, status: statusFilter, sortBy };

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(queryParams),
    queryFn: () => projectService.list(queryParams),
  });

  const createMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectService.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries();
      setFormOpen(false);
      showToast(`Created project "${created.name}"`, 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Create failed', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ProjectFormValues }) =>
      projectService.update(id, values),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries();
      setEditingProject(null);
      setFormOpen(false);
      showToast(`Updated project "${updated.name}"`, 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => projectService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast(`Deleted project "${deletingProject?.name ?? ''}"`, 'info');
      setDeletingProject(null);
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const projects = projectsQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(projects.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProjects = projects.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasFilters = Boolean(search) || statusFilter !== 'all' || sortBy !== 'updated';

  return (
    <Box>
      <PageHeader
        title="Projects"
        subtitle="Organize technical docs, API specs, and Q&A history inside dedicated project workspaces."
        actions={
          <Button
            variant="contained"
            startIcon={<FolderPlus size={16} />}
            onClick={() => {
              setEditingProject(null);
              setFormOpen(true);
            }}
          >
            New Project
          </Button>
        }
      />

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setSortBy('updated');
          setPage(1);
        }}
      >
        <Box sx={{ minWidth: { xs: '100%', sm: 260 } }}>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Filter projects by name or description..."
          />
        </Box>

        <TextField
          select
          size="small"
          label="Status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ProjectProcessingStatus | 'all');
            setPage(1);
          }}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="all">All Statuses</MenuItem>
          <MenuItem value="idle">Healthy</MenuItem>
          <MenuItem value="processing">Indexing</MenuItem>
          <MenuItem value="attention">Needs Attention</MenuItem>
        </TextField>

        <TextField
          select
          size="small"
          label="Sort by"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="updated">Recent Activity</MenuItem>
          <MenuItem value="name">Name (A–Z)</MenuItem>
          <MenuItem value="documents">Most Documents</MenuItem>
          <MenuItem value="chunks">Most Chunks</MenuItem>
        </TextField>
      </FilterBar>

      {projectsQuery.isLoading ? (
        <LoadingSkeleton variant="cards" count={4} />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={
            projectsQuery.error instanceof Error
              ? projectsQuery.error.message
              : 'Unable to load projects.'
          }
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={26} />}
          title={hasFilters ? 'No matching projects' : 'No projects created yet'}
          description={
            hasFilters
              ? 'Try clearing or adjusting your search query and status filter.'
              : 'Create your first project to upload documentation and start asking questions.'
          }
          actionLabel={hasFilters ? 'Reset filters' : 'Create Project'}
          onAction={() => {
            if (hasFilters) {
              setSearch('');
              setStatusFilter('all');
              setSortBy('updated');
            } else {
              setEditingProject(null);
              setFormOpen(true);
            }
          }}
        />
      ) : (
        <>
          <Grid2 container spacing={2.5}>
            {pagedProjects.map((project) => (
              <Grid2 key={project.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                <ProjectCard
                  project={project}
                  onOpen={(id) => navigate(`/projects/${id}`)}
                  onEdit={(p) => {
                    setEditingProject(p);
                    setFormOpen(true);
                  }}
                  onDelete={(p) => setDeletingProject(p)}
                />
              </Grid2>
            ))}
          </Grid2>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3.5 }}>
              <Pagination
                count={totalPages}
                page={safePage}
                onChange={(_e, next) => setPage(next)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}

      <ProjectFormDialog
        open={formOpen}
        initialProject={editingProject}
        loading={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setFormOpen(false);
          setEditingProject(null);
        }}
        onSubmit={async (values) => {
          if (editingProject) {
            await updateMutation.mutateAsync({ id: editingProject.id, values });
          } else {
            await createMutation.mutateAsync(values);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingProject)}
        title="Delete Project?"
        description={
          API_CONFIG.useMockServices
            ? `Delete "${deletingProject?.name ?? ''}" and all of its demo documents, chunks, and conversation history? This updates local Phase 1 demo state.`
            : `Delete "${deletingProject?.name ?? ''}" and permanently remove all associated documents, chunks, and conversations from MongoDB?`
        }
        confirmLabel="Delete Project"
        loading={deleteMutation.isPending}
        onClose={() => setDeletingProject(null)}
        onConfirm={() => {
          if (deletingProject) deleteMutation.mutate(deletingProject.id);
        }}
      />
    </Box>
  );
}
