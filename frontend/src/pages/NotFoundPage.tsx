import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        minHeight: '70vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
      }}
    >
      <Paper variant="outlined" sx={{ p: { xs: 4, sm: 6 }, maxWidth: 480, textAlign: 'center', borderRadius: 3 }}>
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: 2.5,
            mx: 'auto',
            mb: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'action.hover',
            color: 'primary.main',
          }}
        >
          <Compass size={28} />
        </Box>
        <Typography variant="h1" sx={{ fontSize: '2.5rem', mb: 1 }}>
          404
        </Typography>
        <Typography variant="h4" gutterBottom>
          Page not found
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          The route you requested does not exist in DevDocs AI. Return to the workspace dashboard
          or search indexed documentation.
        </Typography>
        <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap">
          <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button
            variant="contained"
            startIcon={<LayoutDashboard size={16} />}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
