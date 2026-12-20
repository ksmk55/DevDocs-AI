import { Box, Button, Paper, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        p: { xs: 3, sm: 4 },
        textAlign: 'center',
        borderRadius: 3,
        borderColor: alpha(theme.palette.error.main, 0.3),
        backgroundColor: alpha(theme.palette.error.main, 0.04),
      })}
    >
      <Box
        sx={(theme) => ({
          width: 48,
          height: 48,
          borderRadius: 2,
          mx: 'auto',
          mb: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.error.main,
          backgroundColor: alpha(theme.palette.error.main, 0.12),
        })}
      >
        <AlertTriangle size={24} />
      </Box>
      <Typography variant="h4" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460, mx: 'auto', mb: 2.5 }}>
        {message}
      </Typography>
      {onRetry && (
        <Button variant="outlined" color="error" startIcon={<RefreshCw size={15} />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </Paper>
  );
}
