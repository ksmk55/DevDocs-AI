import { Breadcrumbs as MuiBreadcrumbs, Link, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import { mockRepository } from '../../mock/repository';
import { API_CONFIG } from '../../services/apiClient';
import type { Conversation, DocumentRecord, Project } from '../../types';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  new: 'New Project',
  documents: 'Documents',
  assistant: 'AI Assistant',
  conversations: 'Conversations',
  search: 'Search',
  github: 'GitHub Repositories',
  activity: 'Activity',
  settings: 'Settings',
  profile: 'Profile',
  preferences: 'Preferences',
};

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  const location = useLocation();
  const params = useParams();
  const queryClient = useQueryClient();

  const computedItems: BreadcrumbItem[] = items ?? (() => {
    const segments = location.pathname.split('/').filter(Boolean);
    const list: BreadcrumbItem[] = [{ label: 'Workspace', to: '/dashboard' }];

    const mockState = API_CONFIG.useMockServices ? mockRepository.getState() : null;
    const cachedProjects = queryClient
      .getQueriesData<Project[]>({ queryKey: ['projects'] })
      .flatMap(([, data]) => (Array.isArray(data) ? data : []));
    const cachedSingleProject = params.projectId
      ? queryClient.getQueryData<Project>(['project', params.projectId])
      : undefined;
    const cachedDoc = params.documentId
      ? queryClient.getQueryData<{ document: DocumentRecord }>(['document', params.documentId])
      : undefined;
    const cachedConv = params.conversationId
      ? queryClient.getQueryData<{ conversation: Conversation }>([
          'conversation',
          params.conversationId,
        ])
      : undefined;

    let accumulated = '';
    segments.forEach((seg, idx) => {
      accumulated += `/${seg}`;
      const isLast = idx === segments.length - 1;
      let label = ROUTE_LABELS[seg] ?? seg;

      if (params.projectId && seg === params.projectId) {
        label =
          cachedSingleProject?.name ??
          cachedProjects.find((p) => p.id === seg)?.name ??
          mockState?.projects.find((p) => p.id === seg)?.name ??
          'Project';
      } else if (params.documentId && seg === params.documentId) {
        label =
          cachedDoc?.document?.filename ??
          mockState?.documents.find((d) => d.id === seg)?.filename ??
          'Document';
      } else if (params.conversationId && seg === params.conversationId) {
        label =
          cachedConv?.conversation?.title ??
          mockState?.conversations.find((c) => c.id === seg)?.title ??
          'Conversation';
      }

      list.push({
        label,
        to: isLast ? undefined : accumulated,
      });
    });

    return list;
  })();

  return (
    <MuiBreadcrumbs
      aria-label="Breadcrumb"
      separator={<ChevronRight size={14} />}
      sx={{ mb: 1.5, '& .MuiBreadcrumbs-ol': { flexWrap: 'wrap' } }}
    >
      {computedItems.map((item, idx) => {
        const isLast = idx === computedItems.length - 1;
        if (isLast || !item.to) {
          return (
            <Typography
              key={`${item.label}-${idx}`}
              variant="caption"
              color="text.primary"
              fontWeight={600}
              noWrap
              sx={{ maxWidth: 260 }}
            >
              {item.label}
            </Typography>
          );
        }

        return (
          <Link
            key={`${item.label}-${idx}`}
            component={RouterLink}
            to={item.to}
            underline="hover"
            color="text.secondary"
            variant="caption"
            sx={{ fontWeight: 500 }}
          >
            {item.label}
          </Link>
        );
      })}
    </MuiBreadcrumbs>
  );
}
