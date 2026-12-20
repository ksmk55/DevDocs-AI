import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { API_CONFIG } from '../../services/apiClient';

interface ChatComposerProps {
  onSend: (question: string, simulateError?: boolean) => Promise<void> | void;
  disabled?: boolean;
  loading?: boolean;
  projectName?: string;
}

export function ChatComposer({
  onSend,
  disabled = false,
  loading = false,
  projectName,
}: ChatComposerProps) {
  const [question, setQuestion] = useState('');
  const [simulateError, setSimulateError] = useState(false);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || disabled || loading) return;
    setQuestion('');
    await onSend(trimmed, simulateError);
  };

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      variant="outlined"
      sx={{ p: 1.5, borderRadius: 2.5 }}
    >
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={6}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void handleSubmit();
          }
        }}
        placeholder={
          projectName
            ? `Ask a technical question about ${projectName}... (Enter to send, Shift+Enter for new line)`
            : 'Select a project to ask grounded questions...'
        }
        disabled={disabled || loading}
        inputProps={{ 'aria-label': 'Ask AI Assistant question' }}
        sx={{
          '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
          '& .MuiOutlinedInput-root': { backgroundColor: 'transparent', p: 0.5 },
        }}
      />

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
          <Typography variant="caption" color="text.secondary">
            {API_CONFIG.useMockServices
              ? 'Phase 1 Demo Assistant — responses use local mock document matching.'
              : 'Grounded RAG Assistant — answers cite retrieved MongoDB document chunks.'}
          </Typography>
          {API_CONFIG.useMockServices && (
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Checkbox
                  size="small"
                  checked={simulateError}
                  onChange={(e) => setSimulateError(e.target.checked)}
                  sx={{ p: 0.4 }}
                />
              }
              label={
                <Typography variant="caption" color="text.secondary">
                  Simulate error
                </Typography>
              }
            />
          )}
        </Stack>

        <Box sx={{ alignSelf: { xs: 'flex-end', sm: 'center' } }}>
          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={disabled || loading || !question.trim()}
            endIcon={<Send size={14} />}
          >
            {loading ? 'Thinking...' : 'Ask Question'}
          </Button>
        </Box>
      </Stack>
    </Paper>
  );
}
