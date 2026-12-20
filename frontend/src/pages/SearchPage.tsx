import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, FileText, History, Search as SearchIcon, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { SearchBar } from '../components/common/SearchBar';
import { StatusBadge } from '../components/common/StatusBadge';
import { PageHeader } from '../components/layout/PageHeader';
import { API_CONFIG } from '../services/apiClient';
import { projectService } from '../services/projectService';
import { searchService } from '../services/searchService';
import type { DocumentFileType } from '../types';
import { queryKeys } from '../utils/queryKeys';

const SUGGESTED_QUERIES = [
  'JWT access token',
  'MongoDB vector index',
  'webhook signature',
  'idempotency',
  'finalizer',
  'WCAG contrast',
];

export function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const submittedQuery = searchParams.get('q') ?? '';
  const [queryInput, setQueryInput] = useState(submittedQuery);
  const [projectId, setProjectId] = useState('all');
  const [fileType, setFileType] = useState<DocumentFileType | 'all'>('all');

  useEffect(() => {
    setQueryInput(submittedQuery);
  }, [submittedQuery]);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const searchQuery = useQuery({
    queryKey: queryKeys.search({ query: submittedQuery, projectId, fileType }),
    queryFn: () =>
      searchService.searchDocuments({
        query: submittedQuery,
        projectId,
        fileType,
      }),
    enabled: Boolean(submittedQuery.trim()),
  });

  const handleRunSearch = (nextTerm?: string) => {
    const term = (nextTerm ?? queryInput).trim();
    setQueryInput(term);
    if (term) {
      setSearchParams({ q: term });
    } else {
      setSearchParams({});
    }
  };

  const recentSearches = searchService.getRecentSearches();
  const results = searchQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  return (
    <Box>
      <PageHeader
        title="Document Search"
        subtitle={
          API_CONFIG.useMockServices
            ? 'Search across indexed documentation chunks. Phase 1 uses local text matching; semantic vector search runs in Phase 2.'
            : 'Semantic vector search + hybrid keyword matching across your permitted MongoDB document chunks.'
        }
        badge={
          <StatusBadge
            status={API_CONFIG.useMockServices ? 'demo' : 'success'}
            label={
              API_CONFIG.useMockServices
                ? 'Local Text Matching (Demo)'
                : 'MongoDB Vector + Hybrid Search'
            }
          />
        }
      />

      {API_CONFIG.useMockServices && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2.5 }}>
          Phase 1 performs client-side keyword matching over mock document chunks. Vector embeddings
          and MongoDB Atlas Vector Search (plus hybrid ranking) activate in Phase 2.
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
            <Box sx={{ flex: 1 }}>
              <SearchBar
                value={queryInput}
                onChange={setQueryInput}
                onSubmit={() => handleRunSearch()}
                placeholder="Search filenames, headings, APIs, or technical concepts..."
                size="medium"
              />
            </Box>
            <Button
              variant="contained"
              size="large"
              startIcon={<SearchIcon size={17} />}
              onClick={() => handleRunSearch()}
              disabled={!queryInput.trim()}
            >
              Search Docs
            </Button>
          </Stack>

          <FilterBar
            hasActiveFilters={projectId !== 'all' || fileType !== 'all'}
            onReset={() => {
              setProjectId('all');
              setFileType('all');
            }}
          >
            <TextField
              select
              size="small"
              label="Project Scope"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              sx={{ minWidth: 200 }}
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
              label="Document Type"
              value={fileType}
              onChange={(e) => setFileType(e.target.value as DocumentFileType | 'all')}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="all">All Types</MenuItem>
              <MenuItem value="pdf">PDF</MenuItem>
              <MenuItem value="md">Markdown</MenuItem>
              <MenuItem value="txt">TXT</MenuItem>
            </TextField>
          </FilterBar>

          {/* Suggested & Recent Queries */}
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mr: 0.5 }}>
                <Sparkles size={14} />
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Suggested:
                </Typography>
              </Stack>
              {SUGGESTED_QUERIES.map((q) => (
                <Chip
                  key={q}
                  label={q}
                  size="small"
                  variant="outlined"
                  clickable
                  onClick={() => handleRunSearch(q)}
                />
              ))}
            </Stack>

            {recentSearches.length > 0 && (
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mr: 0.5 }}>
                  <History size={14} />
                  <Typography variant="caption" fontWeight={700} color="text.secondary">
                    Recent:
                  </Typography>
                </Stack>
                {recentSearches.map((q) => (
                  <Chip
                    key={q}
                    label={q}
                    size="small"
                    clickable
                    onClick={() => handleRunSearch(q)}
                  />
                ))}
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      {!submittedQuery.trim() ? (
        <EmptyState
          icon={<SearchIcon size={26} />}
          title="Search across indexed developer docs"
          description="Enter keywords or select one of the suggested queries above to match excerpts across projects."
        />
      ) : searchQuery.isLoading ? (
        <LoadingSkeleton variant="cards" count={3} />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<FileText size={26} />}
          title={`No text matches for "${submittedQuery}"`}
          description="Try broader keywords, switch project filters back to All Projects, or verify the target document is Indexed."
          actionLabel="Clear Search"
          onAction={() => handleRunSearch('')}
        />
      ) : (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Found <strong>{results.length}</strong> matching chunk(s) using local text matching
          </Typography>

          <Stack spacing={2}>
            {results.map((result) => (
              <Card
                key={result.id}
                sx={{
                  cursor: 'pointer',
                  '&:hover': { borderColor: 'primary.main' },
                }}
                onClick={() => navigate(`/documents/${result.documentId}`)}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                    sx={{ mb: 1 }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                      <FileText size={16} />
                      <Typography variant="h5">{result.filename}</Typography>
                      <Chip
                        size="small"
                        label={result.projectName}
                        sx={{
                          borderLeft: `3px solid ${result.projectColor}`,
                          height: 22,
                          fontSize: '0.72rem',
                        }}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={result.fileType.toUpperCase()}
                        sx={{ height: 22, fontSize: '0.7rem' }}
                      />
                    </Stack>

                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip
                        size="small"
                        color="primary"
                        variant="outlined"
                        label={`${Math.round(result.relevanceScore * 100)}% • ${result.matchLabel}`}
                      />
                      <ArrowUpRight size={16} />
                    </Stack>
                  </Stack>

                  <Typography variant="caption" color="primary.main" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                    {result.pageNumber
                      ? `Page ${result.pageNumber} — ${result.sectionHeading}`
                      : result.sectionHeading}
                  </Typography>

                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                    {result.excerpt}
                  </Typography>

                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {result.matchedTerms.map((term) => (
                      <Chip
                        key={term}
                        size="small"
                        label={`matched: ${term}`}
                        sx={{ height: 20, fontSize: '0.6875rem', fontFamily: '"JetBrains Mono", monospace' }}
                      />
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}
