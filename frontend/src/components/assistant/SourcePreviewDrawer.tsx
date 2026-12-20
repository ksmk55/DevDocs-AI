import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowUpRight, FileText, Hash, Layers, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_CONFIG } from '../../services/apiClient';
import { documentService } from '../../services/documentService';
import type { Citation, DocumentChunk, DocumentRecord } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

interface SourcePreviewDrawerProps {
  citation: Citation | null;
  onClose: () => void;
}

export function SourcePreviewDrawer({ citation, onClose }: SourcePreviewDrawerProps) {
  const navigate = useNavigate();
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [chunk, setChunk] = useState<DocumentChunk | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!citation) {
      setDocument(null);
      setChunk(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    documentService
      .getById(citation.documentId)
      .then(({ document: doc, chunks }) => {
        if (cancelled) return;
        setDocument(doc);
        setChunk(chunks.find((c) => c.id === citation.chunkId) ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setDocument(null);
        setChunk(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [citation]);

  return (
    <Drawer
      anchor="right"
      open={Boolean(citation)}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 480 },
          p: 3,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {citation && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <FileText size={18} />
                <Typography variant="h4" noWrap>
                  {citation.filename}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4 }}>
                {citation.sectionOrPage}
              </Typography>
            </Box>
            <IconButton aria-label="Close source preview" onClick={onClose} size="small">
              <X size={18} />
            </IconButton>
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`${Math.round(citation.relevanceScore * 100)}% ${
                citation.matchType === 'semantic-phase2' ? 'Vector Match' : 'Demo Match'
              }`}
            />
            {document && <StatusBadge status={document.status} />}
            {chunk && (
              <Chip
                size="small"
                variant="outlined"
                icon={<Hash size={12} />}
                label={`Chunk #${chunk.chunkIndex + 1} (${chunk.tokenCount} tokens)`}
              />
            )}
          </Stack>

          <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
            Source grounded in{' '}
            {API_CONFIG.useMockServices ? 'mock record' : 'MongoDB document'}{' '}
            <code>{citation.documentId}</code> / chunk <code>{citation.chunkId}</code>.
          </Alert>

          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Cited Excerpt
          </Typography>
          <Paper
            variant="outlined"
            sx={(theme) => ({
              p: 2,
              borderRadius: 2,
              borderLeft: `3px solid ${theme.palette.primary.main}`,
              backgroundColor: alpha(theme.palette.primary.main, 0.04),
              mb: 2.5,
            })}
          >
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
              {chunk?.content ?? citation.excerpt}
            </Typography>
          </Paper>

          {loading ? (
            <Typography variant="caption" color="text.secondary">
              Loading document metadata...
            </Typography>
          ) : (
            document && (
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Document Context & Metadata
                </Typography>
                <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2 }}>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        File Type
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {document.fileType.toUpperCase()}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Size
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatBytes(document.sizeBytes)}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Total Chunks
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {document.chunkCount}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Uploaded
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatDate(document.uploadedAt)}
                      </Typography>
                    </Stack>
                  </Stack>
                </Paper>
              </Box>
            )
          )}

          {document && (
            <Box sx={{ flex: 1, minHeight: 120, overflowY: 'auto', mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Raw Document Preview
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: '0.78rem',
                  whiteSpace: 'pre-wrap',
                  maxHeight: 240,
                  overflowY: 'auto',
                }}
              >
                {document.rawContent}
              </Paper>
            </Box>
          )}

          <Divider sx={{ my: 1.5 }} />

          <Stack direction="row" spacing={1.5} justifyContent="flex-end">
            <Button onClick={onClose} color="inherit">
              Close
            </Button>
            <Button
              variant="contained"
              endIcon={<ArrowUpRight size={16} />}
              startIcon={<Layers size={15} />}
              onClick={() => {
                onClose();
                navigate(`/documents/${citation.documentId}`);
              }}
            >
              Open Document Page
            </Button>
          </Stack>
        </>
      )}
    </Drawer>
  );
}
