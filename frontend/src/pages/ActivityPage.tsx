import { Box, Card, CardContent, MenuItem, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Activity as ActivityIcon } from 'lucide-react';
import { useState } from 'react';
import { ActivityTimeline } from '../components/common/ActivityTimeline';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { PageHeader } from '../components/layout/PageHeader';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import { queryKeys } from '../utils/queryKeys';

export function ActivityPage() {
  const [projectId, setProjectId] = useState('all');

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const activityQuery = useQuery({
    queryKey: queryKeys.activity(projectId),
    queryFn: () => dashboardService.listActivity(projectId),
  });

  const projects = projectsQuery.data ?? [];
  const events = activityQuery.data ?? [];

  return (
    <Box>
      <PageHeader
        title="Workspace Activity"
        subtitle="Audit log of demo document uploads, indexing completions, AI queries, and project updates."
      />

      <FilterBar
        hasActiveFilters={projectId !== 'all'}
        onReset={() => setProjectId('all')}
      >
        <TextField
          select
          size="small"
          label="Project Scope"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="all">All Projects</MenuItem>
          {projects.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name}
            </MenuItem>
          ))}
        </TextField>
      </FilterBar>

      {activityQuery.isLoading ? (
        <LoadingSkeleton variant="table" count={5} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<ActivityIcon size={26} />}
          title="No activity in this scope"
          description="Try switching back to All Projects or perform an action like uploading a demo document."
          actionLabel="Show All Projects"
          onAction={() => setProjectId('all')}
        />
      ) : (
        <Card>
          <CardContent sx={{ p: 3 }}>
            <ActivityTimeline events={events} />
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
