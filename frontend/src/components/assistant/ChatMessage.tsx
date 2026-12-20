import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Grid2,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Bot, Check, Copy, RefreshCw, Sparkles, User } from 'lucide-react';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage as ChatMessageType, Citation } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { CodeBlock } from '../common/CodeBlock';
import { CitationCard } from './CitationCard';

interface ChatMessageProps {
  message: ChatMessageType;
  isLatestAssistant?: boolean;
  selectedCitationId?: string;
  showRelevanceScores?: boolean;
  codeBlockWrap?: boolean;
  onSelectCitation: (citation: Citation) => void;
  onFollowUpClick?: (question: string) => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
}

export function ChatMessage({
  message,
  isLatestAssistant = false,
  selectedCitationId,
  showRelevanceScores = true,
  codeBlockWrap = false,
  onSelectCitation,
  onFollowUpClick,
  onRegenerate,
  regenerating = false,
}: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (isUser) {
    return (
      <Stack direction="row" justifyContent="flex-end" spacing={1.5} alignItems="flex-start">
        <Paper
          sx={(theme) => ({
            px: 2.25,
            py: 1.5,
            maxWidth: { xs: '90%', md: '72%' },
            borderRadius: 2.5,
            borderTopRightRadius: 4,
            backgroundColor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            border: 'none',
          })}
        >
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', color: 'inherit' }}>
            {message.content}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              mt: 0.75,
              textAlign: 'right',
              color: alpha('#FFFFFF', 0.78),
              fontSize: '0.7rem',
            }}
          >
            {formatDateTime(message.createdAt)}
          </Typography>
        </Paper>
        <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', mt: 0.25 }}>
          <User size={16} />
        </Avatar>
      </Stack>
    );
  }

  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start">
      <Avatar
        sx={(theme) => ({
          width: 32,
          height: 32,
          mt: 0.25,
          bgcolor: alpha(theme.palette.primary.main, 0.14),
          color: theme.palette.primary.main,
        })}
      >
        <Bot size={18} />
      </Avatar>

      <Paper
        variant="outlined"
        sx={{
          flex: 1,
          minWidth: 0,
          p: { xs: 2, sm: 2.5 },
          borderRadius: 2.5,
          borderTopLeftRadius: 4,
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          sx={{ mb: 1.25 }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="caption" fontWeight={700} color="primary.main">
              DevDocs Assistant
            </Typography>
            <Chip
              size="small"
              icon={<Sparkles size={11} />}
              label={message.modelLabel ?? 'Phase 1 Demo'}
              sx={{ height: 20, fontSize: '0.6875rem' }}
            />
          </Stack>

          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
              {formatDateTime(message.createdAt)}
            </Typography>
            {message.status === 'complete' && (
              <Tooltip title={copied ? 'Copied response' : 'Copy response'}>
                <IconButton aria-label="Copy assistant response" size="small" onClick={handleCopy}>
                  {copied ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
                </IconButton>
              </Tooltip>
            )}
            {isLatestAssistant && onRegenerate && (
              <Tooltip title="Regenerate response">
                <IconButton
                  aria-label="Regenerate response"
                  size="small"
                  disabled={regenerating}
                  onClick={onRegenerate}
                >
                  <RefreshCw size={14} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Stack>

        {message.status === 'error' ? (
          <Alert
            severity="error"
            action={
              onRegenerate && (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<RefreshCw size={14} />}
                  onClick={onRegenerate}
                  disabled={regenerating}
                >
                  Retry
                </Button>
              )
            }
          >
            {message.errorMessage ?? 'Unable to generate response.'}
          </Alert>
        ) : (
          <Box
            sx={{
              '& p': { mt: 0, mb: 1.25, lineHeight: 1.65 },
              '& p:last-child': { mb: 0 },
              '& h3': { fontSize: '0.95rem', fontWeight: 700, mt: 2, mb: 0.75 },
              '& ul, & ol': { pl: 2.5, my: 1 },
              '& li': { mb: 0.5, lineHeight: 1.6 },
              '& code': {
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '0.82em',
                px: 0.6,
                py: 0.15,
                borderRadius: 1,
                backgroundColor: 'action.hover',
              },
              '& blockquote': {
                m: 0,
                my: 1.25,
                pl: 1.75,
                borderLeft: '3px solid',
                borderColor: 'divider',
                color: 'text.secondary',
              },
            }}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className ?? '');
                  const codeString = String(children).replace(/\n$/, '');
                  if (match) {
                    return (
                      <CodeBlock
                        code={codeString}
                        language={match[1]}
                        wrapLines={codeBlockWrap}
                      />
                    );
                  }
                  return (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </Box>
        )}

        {/* Grounded Citations */}
        {message.citations.length > 0 && (
          <Box sx={{ mt: 2.25, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography
              variant="caption"
              fontWeight={700}
              color="text.secondary"
              sx={{ display: 'block', mb: 1, textTransform: 'uppercase', letterSpacing: '0.04em' }}
            >
              Cited Sources ({message.citations.length})
            </Typography>
            <Grid2 container spacing={1.25}>
              {message.citations.map((cit, idx) => (
                <Grid2 key={cit.id} size={{ xs: 12, sm: 6 }}>
                  <CitationCard
                    citation={cit}
                    index={idx}
                    selected={selectedCitationId === cit.id}
                    showRelevanceScore={showRelevanceScores}
                    onSelect={onSelectCitation}
                  />
                </Grid2>
              ))}
            </Grid2>
          </Box>
        )}

        {/* Follow-up suggestions */}
        {isLatestAssistant &&
          message.followUpSuggestions &&
          message.followUpSuggestions.length > 0 &&
          onFollowUpClick && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
              {message.followUpSuggestions.map((suggestion) => (
                <Chip
                  key={suggestion}
                  label={suggestion}
                  size="small"
                  variant="outlined"
                  clickable
                  onClick={() => onFollowUpClick(suggestion)}
                  sx={{ fontSize: '0.75rem' }}
                />
              ))}
            </Stack>
          )}
      </Paper>
    </Stack>
  );
}
