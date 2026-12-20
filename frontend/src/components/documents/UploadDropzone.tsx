import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircle2, FileText, UploadCloud, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { API_CONFIG } from '../../services/apiClient';
import { documentService } from '../../services/documentService';
import type { DocumentRecord, Project } from '../../types';
import { formatBytes } from '../../utils/formatters';
import { FormDialog } from '../common/FormDialog';

const ALLOWED_EXTENSIONS = ['.pdf', '.md', '.markdown', '.txt'];
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB demo limit

interface UploadDropzoneProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  defaultProjectId?: string;
  onUploadComplete?: (doc: DocumentRecord) => void;
}

function validateFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!validExt) {
    return 'Unsupported file type. Upload a PDF (.pdf), Markdown (.md), or plain-text (.txt) file.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} limit.`;
  }
  return null;
}

export function UploadDropzone({
  open,
  onClose,
  projects,
  defaultProjectId,
  onUploadComplete,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    defaultProjectId ?? projects[0]?.id ?? ''
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [stageProgress, setStageProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [completedDoc, setCompletedDoc] = useState<DocumentRecord | null>(null);

  const effectiveProjectId =
    selectedProjectId && projects.some((p) => p.id === selectedProjectId)
      ? selectedProjectId
      : projects[0]?.id ?? '';

  useEffect(() => {
    if (!open) return;
    if (defaultProjectId && projects.some((p) => p.id === defaultProjectId)) {
      setSelectedProjectId(defaultProjectId);
    } else if (!projects.some((p) => p.id === selectedProjectId) && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [open, defaultProjectId, projects, selectedProjectId]);

  const resetState = () => {
    setSelectedFile(null);
    setValidationError(null);
    setUploading(false);
    setStageProgress(0);
    setStageLabel('');
    setCompletedDoc(null);
    setSimulateFailure(false);
  };

  const handleClose = () => {
    if (uploading) return;
    resetState();
    onClose();
  };

  const handlePickFile = (file: File | undefined) => {
    setCompletedDoc(null);
    if (!file) return;
    const error = validateFile(file);
    if (error) {
      setValidationError(error);
      setSelectedFile(null);
      return;
    }
    setValidationError(null);
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setValidationError('Select a PDF, Markdown, or text file first.');
      return;
    }
    if (!effectiveProjectId) {
      setValidationError('Create or select a destination project first.');
      return;
    }

    setValidationError(null);
    setUploading(true);
    setStageProgress(10);
    setStageLabel('File received');

    try {
      const result = await documentService.uploadDemoDocument(
        {
          projectId: effectiveProjectId,
          file: selectedFile,
          simulateFailure,
        },
        (stageIdx, doc) => {
          const pct = Math.round(((stageIdx + 1) / doc.stages.length) * 100);
          setStageProgress(pct);
          setStageLabel(doc.stages[stageIdx]?.label ?? 'Processing');
        }
      );

      setCompletedDoc(result);
      onUploadComplete?.(result);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Demo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const isMock = API_CONFIG.useMockServices;

  return (
    <FormDialog
      open={open}
      onClose={handleClose}
      title={isMock ? 'Upload Demo Documentation' : 'Upload Documentation'}
      subtitle={
        isMock
          ? 'Phase 1 simulates file upload, text extraction, and indexing in local browser memory.'
          : 'Files are securely stored, parsed, chunked, embedded, and indexed in MongoDB.'
      }
      actions={
        <>
          <Button onClick={handleClose} color="inherit" disabled={uploading}>
            {completedDoc ? 'Done' : 'Cancel'}
          </Button>
          {!completedDoc && (
            <Button
              variant="contained"
              onClick={handleUpload}
              disabled={uploading || !selectedFile || projects.length === 0}
              startIcon={<UploadCloud size={16} />}
            >
              {uploading
                ? isMock
                  ? 'Processing Demo...'
                  : 'Uploading & Indexing...'
                : isMock
                ? 'Start Demo Upload'
                : 'Upload & Index'}
            </Button>
          )}
        </>
      }
    >
      <Stack spacing={2.25}>
        <Alert severity="info" variant="outlined">
          {isMock
            ? 'Local demo ingestion only — real file storage, PDF binary parsing, and MongoDB vector indexing are connected in Phase 2.'
            : 'Uploaded PDF, Markdown, and TXT files enter the 7-stage backend pipeline for text extraction, chunking, and MongoDB vector indexing.'}
        </Alert>

        <TextField
          select
          label="Destination Project"
          fullWidth
          value={effectiveProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          disabled={uploading || projects.length === 0}
        >
          {projects.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name}
            </MenuItem>
          ))}
        </TextField>

        {/* Dropzone box */}
        <Paper
          variant="outlined"
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handlePickFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => {
            if (!uploading) inputRef.current?.click();
          }}
          sx={(theme) => ({
            p: 3.5,
            textAlign: 'center',
            borderStyle: 'dashed',
            borderWidth: 2,
            borderColor: dragActive ? theme.palette.primary.main : theme.palette.divider,
            backgroundColor: dragActive
              ? alpha(theme.palette.primary.main, 0.06)
              : theme.palette.action.hover,
            cursor: uploading ? 'default' : 'pointer',
            borderRadius: 2.5,
          })}
        >
          <input
            ref={inputRef}
            type="file"
            hidden
            accept=".pdf,.md,.markdown,.txt"
            data-testid="upload-file-input"
            onChange={(e) => handlePickFile(e.target.files?.[0])}
          />
          <Box
            sx={(theme) => ({
              width: 48,
              height: 48,
              borderRadius: 2,
              mx: 'auto',
              mb: 1.25,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: theme.palette.primary.main,
              backgroundColor: alpha(theme.palette.primary.main, 0.12),
            })}
          >
            <UploadCloud size={22} />
          </Box>
          <Typography variant="body1" fontWeight={600}>
            Drag & drop your file here, or click to browse
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            Supported: PDF, Markdown (.md), Plain Text (.txt) — Max 15 MB
          </Typography>
        </Paper>

        {selectedFile && (
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
              <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
                <FileText size={18} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600} noWrap>
                    {selectedFile.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatBytes(selectedFile.size)}
                  </Typography>
                </Box>
              </Stack>
              {!uploading && !completedDoc && (
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => setSelectedFile(null)}
                  startIcon={<X size={14} />}
                >
                  Clear
                </Button>
              )}
            </Stack>
          </Paper>
        )}

        {isMock && (
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={simulateFailure}
                disabled={uploading}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
            }
            label={
              <Typography variant="caption" color="text.secondary">
                Simulate processing error (for testing retry & failure recovery UI)
              </Typography>
            }
          />
        )}

        {validationError && <Alert severity="error">{validationError}</Alert>}

        {uploading && (
          <Box>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
              <Typography variant="caption" fontWeight={600}>
                Stage: {stageLabel}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {stageProgress}%
              </Typography>
            </Stack>
            <LinearProgress variant="determinate" value={stageProgress} sx={{ height: 6, borderRadius: 3 }} />
          </Box>
        )}

        {completedDoc && completedDoc.status === 'Indexed' && (
          <Alert icon={<CheckCircle2 size={18} />} severity="success">
            <strong>{completedDoc.filename}</strong>{' '}
            {isMock ? 'completed simulated indexing' : 'completed vector indexing'} with{' '}
            {completedDoc.chunkCount} {isMock ? 'demo ' : ''}chunk(s).
          </Alert>
        )}

        {completedDoc && completedDoc.status === 'Failed' && (
          <Alert severity="warning">
            <strong>{completedDoc.filename}</strong>{' '}
            {completedDoc.errorMessage ??
              'stopped during processing. You can inspect and retry it in the documents table.'}
          </Alert>
        )}
      </Stack>
    </FormDialog>
  );
}
