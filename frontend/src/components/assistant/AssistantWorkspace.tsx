import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Eraser,
  History,
  MessageSquarePlus,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { API_CONFIG, ApiClientError } from '../../services/apiClient';
import { assistantService } from '../../services/assistantService';
import { conversationService } from '../../services/conversationService';
import { documentService } from '../../services/documentService';
import { projectService } from '../../services/projectService';
import { settingsService } from '../../services/settingsService';
import type { Citation } from '../../types';
import { formatRelativeTime } from '../../utils/formatters';
import { queryKeys } from '../../utils/queryKeys';
import { ChatComposer } from './ChatComposer';
import { ChatMessage } from './ChatMessage';
import { SourcePreviewDrawer } from './SourcePreviewDrawer';

const SUGGESTED_QUESTIONS = [
  'Explain this project architecture.',
  'How does authentication work?',
  'Where is database configuration documented?',
  'Which API handles user registration?',
  'Explain the database schema.',
  'Summarize this documentation.',
  'What is missing from this implementation guide?',
];

interface AssistantWorkspaceProps {
  lockedProjectId?: string;
  initialConversationId?: string;
  compactHeader?: boolean;
}

export function AssistantWorkspace({
  lockedProjectId,
  initialConversationId,
  compactHeader = false,
}: AssistantWorkspaceProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const settingsQuery = useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => settingsService.fetchSettings(),
  });
  const settings = settingsQuery.data ?? settingsService.getSettings();

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    lockedProjectId ?? settings.defaultProjectId ?? 'proj-devdocs-api'
  );
  const [selectedDocumentId, setSelectedDocumentId] = useState<string>('all');
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(
    initialConversationId
  );
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (lockedProjectId) {
      setSelectedProjectId(lockedProjectId);
    }
  }, [lockedProjectId]);

  useEffect(() => {
    setActiveConversationId(initialConversationId);
  }, [initialConversationId]);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: () => projectService.list(),
  });

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const effectiveProjectId =
    projects.find((p) => p.id === selectedProjectId)?.id ?? projects[0]?.id ?? '';

  useEffect(() => {
    if (lockedProjectId || activeConversationId || projects.length === 0) return;
    if (!projects.some((p) => p.id === selectedProjectId)) {
      const preferred = settings.defaultProjectId;
      setSelectedProjectId(
        preferred && projects.some((p) => p.id === preferred) ? preferred : projects[0].id
      );
    }
  }, [lockedProjectId, activeConversationId, projects, selectedProjectId, settings.defaultProjectId]);

  const docsQuery = useQuery({
    queryKey: queryKeys.documents({ projectId: effectiveProjectId, status: 'Indexed' }),
    queryFn: () =>
      documentService.list({
        projectId: effectiveProjectId,
        status: 'Indexed',
      }),
    enabled: Boolean(effectiveProjectId),
  });

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations({ projectId: effectiveProjectId }),
    queryFn: () => conversationService.list({ projectId: effectiveProjectId, sortBy: 'updatedAt' }),
    enabled: Boolean(effectiveProjectId),
  });

  const activeConversationQuery = useQuery({
    queryKey: queryKeys.conversation(activeConversationId ?? 'none'),
    queryFn: () => conversationService.getById(activeConversationId!),
    enabled: Boolean(activeConversationId),
  });

  // Sync project selector when viewing a specific conversation route
  useEffect(() => {
    if (activeConversationQuery.data && !lockedProjectId) {
      setSelectedProjectId(activeConversationQuery.data.conversation.projectId);
    }
  }, [activeConversationQuery.data, lockedProjectId]);

  const messages = activeConversationQuery.data?.messages ?? [];

  useEffect(() => {
    if (messages.length > 0 && messagesEndRef.current?.scrollIntoView) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const askMutation = useMutation({
    mutationFn: (vars: { question: string; simulateError?: boolean }) =>
      assistantService.askQuestion({
        projectId: effectiveProjectId,
        conversationId: activeConversationId,
        question: vars.question,
        documentIdFilter: selectedDocumentId,
        simulateError: vars.simulateError,
      }),
    onSuccess: (result) => {
      setActiveConversationId(result.conversationId);
      void queryClient.invalidateQueries();
      if (
        settings.assistant.autoOpenFirstCitation &&
        result.assistantMessage.citations.length > 0
      ) {
        setSelectedCitation(result.assistantMessage.citations[0]);
      }
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.details?.conversationId) {
        setActiveConversationId(err.details.conversationId);
        void queryClient.invalidateQueries();
      }
      showToast(err instanceof Error ? err.message : 'Unable to send question', 'error');
    },
  });

  const regenerateMutation = useMutation({
    mutationFn: () => {
      if (!activeConversationId) {
        throw new Error('No active conversation.');
      }
      return assistantService.regenerateResponse(
        activeConversationId,
        effectiveProjectId,
        selectedDocumentId
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
      showToast(
        API_CONFIG.useMockServices ? 'Regenerated demo response' : 'Regenerated response',
        'info'
      );
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Unable to regenerate response', 'error');
    },
  });

  const clearMutation = useMutation({
    mutationFn: async () => {
      if (activeConversationId) {
        await conversationService.clearMessages(activeConversationId);
      }
    },
    onSuccess: () => {
      setClearDialogOpen(false);
      void queryClient.invalidateQueries();
      showToast('Conversation cleared', 'info');
    },
  });

  const activeProject = projects.find((p) => p.id === effectiveProjectId);
  const projectDocs = docsQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];

  const handleNewConversation = () => {
    setActiveConversationId(undefined);
    setSelectedCitation(null);
    setMobileHistoryOpen(false);
    if (!lockedProjectId && initialConversationId) {
      navigate('/assistant');
    }
  };

  const handleSelectConversation = (convId: string) => {
    setActiveConversationId(convId);
    setSelectedCitation(null);
    setMobileHistoryOpen(false);
  };

  const renderConversationSidebar = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2 }}>
        <Typography variant="h6">Threads</Typography>
        <Button
          size="small"
          variant="contained"
          startIcon={<MessageSquarePlus size={14} />}
          onClick={handleNewConversation}
        >
          New Chat
        </Button>
      </Stack>
      <Divider />
      <List disablePadding sx={{ flex: 1, overflowY: 'auto', p: 1 }}>
        {conversations.length === 0 ? (
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              No threads for this project yet. Ask a question to start one.
            </Typography>
          </Box>
        ) : (
          conversations.map((conv) => (
            <ListItemButton
              key={conv.id}
              selected={conv.id === activeConversationId}
              onClick={() => handleSelectConversation(conv.id)}
              sx={{ borderRadius: 1.75, mb: 0.5, alignItems: 'flex-start' }}
            >
              <ListItemText
                primary={conv.title}
                secondary={`${conv.messageCount} msgs • ${formatRelativeTime(conv.updatedAt)}`}
                primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
                secondaryTypographyProps={{ variant: 'caption' }}
              />
            </ListItemButton>
          ))
        )}
      </List>
    </Box>
  );

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <Box>
      <Card sx={{ overflow: 'hidden' }}>
        <Box
          sx={{
            display: 'flex',
            minHeight: compactHeader ? 560 : 660,
            maxHeight: { md: 'calc(100vh - 210px)' },
          }}
        >
          {/* Desktop Conversation Sidebar */}
          <Box
            sx={(theme) => ({
              width: 280,
              flexShrink: 0,
              borderRight: `1px solid ${theme.palette.divider}`,
              display: { xs: 'none', md: 'flex' },
              flexDirection: 'column',
            })}
          >
            {renderConversationSidebar()}
          </Box>

          {/* Main Chat Column */}
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {/* Context Selector Toolbar */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              sx={(theme) => ({
                px: 2.25,
                py: 1.5,
                borderBottom: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.background.paper,
              })}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                <Tooltip title="Conversation threads">
                  <IconButton
                    aria-label="Open thread history"
                    size="small"
                    onClick={() => setMobileHistoryOpen(true)}
                    sx={{ display: { xs: 'inline-flex', md: 'none' } }}
                  >
                    <History size={18} />
                  </IconButton>
                </Tooltip>

                {!lockedProjectId && (
                  <TextField
                    select
                    size="small"
                    label="Project Context"
                    value={effectiveProjectId}
                    onChange={(e) => {
                      setSelectedProjectId(e.target.value);
                      setSelectedDocumentId('all');
                      setActiveConversationId(undefined);
                    }}
                    sx={{ minWidth: 200 }}
                  >
                    {projects.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}

                <TextField
                  select
                  size="small"
                  label="Document Scope"
                  value={
                    selectedDocumentId === 'all' ||
                    projectDocs.some((d) => d.id === selectedDocumentId)
                      ? selectedDocumentId
                      : 'all'
                  }
                  onChange={(e) => setSelectedDocumentId(e.target.value)}
                  sx={{ minWidth: 200 }}
                >
                  <MenuItem value="all">
                    All Indexed Docs ({projectDocs.length})
                  </MenuItem>
                  {projectDocs.map((d) => (
                    <MenuItem key={d.id} value={d.id}>
                      {d.filename}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>

              <Stack direction="row" spacing={1} alignItems="center">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<MessageSquarePlus size={14} />}
                  onClick={handleNewConversation}
                  sx={{ display: { xs: 'inline-flex', md: 'none' } }}
                >
                  New
                </Button>
                {activeConversationId && messages.length > 0 && (
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<Eraser size={14} />}
                    onClick={() => setClearDialogOpen(true)}
                  >
                    Clear
                  </Button>
                )}
              </Stack>
            </Stack>

            {/* Messages Region */}
            <Box
              sx={{
                flex: 1,
                overflowY: 'auto',
                p: { xs: 2, sm: 3 },
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
              }}
            >
              {activeConversationId && activeConversationQuery.isLoading ? (
                <LoadingSkeleton variant="chat" />
              ) : activeConversationId && activeConversationQuery.isError ? (
                <ErrorState
                  message={
                    activeConversationQuery.error instanceof Error
                      ? activeConversationQuery.error.message
                      : 'Unable to load conversation.'
                  }
                  onRetry={() => void activeConversationQuery.refetch()}
                />
              ) : messages.length === 0 ? (
                <Box sx={{ my: 'auto', py: 2 }}>
                  <EmptyState
                    icon={<Bot size={26} />}
                    title={`Ask about ${activeProject?.name ?? 'your documentation'}`}
                    description={
                      API_CONFIG.useMockServices
                        ? 'Questions are matched against indexed demo chunks in this project and return structured source citations. No real LLM API calls are made in Phase 1.'
                        : 'Questions retrieve relevant MongoDB vector chunks from this project and return grounded answers with verified source citations.'
                    }
                  />

                  <Box sx={{ mt: 3 }}>
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 1.25 }}>
                      <Sparkles size={15} />
                      <Typography variant="caption" fontWeight={700} color="text.secondary">
                        SUGGESTED DEVELOPER QUESTIONS
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <Chip
                          key={q}
                          label={q}
                          variant="outlined"
                          clickable
                          onClick={() => askMutation.mutate({ question: q })}
                          sx={{ fontWeight: 500 }}
                        />
                      ))}
                    </Stack>
                  </Box>
                </Box>
              ) : (
                <>
                  {messages.map((msg) => (
                    <ChatMessage
                      key={msg.id}
                      message={msg}
                      isLatestAssistant={msg.id === lastAssistantId}
                      selectedCitationId={selectedCitation?.id}
                      showRelevanceScores={settings.assistant.showRelevanceScores}
                      codeBlockWrap={settings.assistant.codeBlockWrap}
                      onSelectCitation={(cit) => setSelectedCitation(cit)}
                      onFollowUpClick={(q) => askMutation.mutate({ question: q })}
                      onRegenerate={() => regenerateMutation.mutate()}
                      regenerating={regenerateMutation.isPending}
                    />
                  ))}
                  {askMutation.isPending && (
                    <Alert severity="info" icon={<Bot size={18} />}>
                      {API_CONFIG.useMockServices
                        ? 'Searching indexed demo chunks and preparing citations...'
                        : 'Searching vector index and generating grounded citations...'}
                    </Alert>
                  )}
                  <div ref={messagesEndRef} />
                </>
              )}
            </Box>

            {/* Composer */}
            <Box
              sx={(theme) => ({
                p: 2,
                borderTop: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.background.paper,
              })}
            >
              <ChatComposer
                projectName={activeProject?.name}
                disabled={!effectiveProjectId}
                loading={askMutation.isPending}
                onSend={async (q, simulateError) => {
                  await askMutation.mutateAsync({ question: q, simulateError });
                }}
              />
            </Box>
          </Box>
        </Box>
      </Card>

      {/* Mobile Conversation Drawer */}
      <Drawer
        anchor="left"
        open={mobileHistoryOpen}
        onClose={() => setMobileHistoryOpen(false)}
        PaperProps={{ sx: { width: 290 } }}
      >
        {renderConversationSidebar()}
      </Drawer>

      {/* Source Citation Preview Drawer */}
      <SourcePreviewDrawer
        citation={selectedCitation}
        onClose={() => setSelectedCitation(null)}
      />

      {/* Clear Conversation Confirmation */}
      <ConfirmDialog
        open={clearDialogOpen}
        title="Clear Conversation Messages?"
        description="This removes all messages from the current conversation thread."
        confirmLabel="Clear Messages"
        loading={clearMutation.isPending}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={() => clearMutation.mutate()}
      />
    </Box>
  );
}
