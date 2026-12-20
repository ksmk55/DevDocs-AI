import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ExternalLink, FileText } from 'lucide-react';
import type { Citation } from '../../types';

interface CitationCardProps {
  citation: Citation;
  index: number;
  selected?: boolean;
  showRelevanceScore?: boolean;
  onSelect: (citation: Citation) => void;
}

export function CitationCard({
  citation,
  index,
  selected = false,
  showRelevanceScore = true,
  onSelect,
}: CitationCardProps) {
  const scorePct = Math.round(citation.relevanceScore * 100);

  return (
    <Paper
      variant="outlined"
      role="button"
      tabIndex={0}
      data-testid="citation-card"
      aria-label={`Open source citation ${index + 1}: ${citation.filename} — ${citation.sectionOrPage}`}
      onClick={() => onSelect(citation)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(citation);
        }
      }}
      sx={(theme) => ({
        p: 1.5,
        borderRadius: 2,
        cursor: 'pointer',
        textAlign: 'left',
        borderColor: selected ? theme.palette.primary.main : theme.palette.divider,
        backgroundColor: selected
          ? alpha(theme.palette.primary.main, 0.06)
          : theme.palette.background.paper,
        '&:hover': {
          borderColor: theme.palette.primary.main,
          backgroundColor: alpha(theme.palette.primary.main, 0.04),
        },
      })}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
          <Box
            sx={(theme) => ({
              width: 20,
              height: 20,
              borderRadius: 1,
              fontSize: '0.7rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: theme.palette.primary.main,
              backgroundColor: alpha(theme.palette.primary.main, 0.12),
              flexShrink: 0,
            })}
          >
            {index + 1}
          </Box>
          <FileText size={14} />
          <Typography variant="body2" fontWeight={600} noWrap>
            {citation.filename}
          </Typography>
        </Stack>

        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
          {showRelevanceScore && (
            <Chip
              size="small"
              label={`${scorePct}% match`}
              sx={{ height: 20, fontSize: '0.6875rem', fontWeight: 600 }}
            />
          )}
          <ExternalLink size={13} />
        </Stack>
      </Stack>

      <Typography
        variant="caption"
        color="primary.main"
        fontWeight={600}
        sx={{ display: 'block', mt: 0.5 }}
      >
        {citation.sectionOrPage}
      </Typography>

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          mt: 0.4,
        }}
      >
        “{citation.excerpt}”
      </Typography>
    </Paper>
  );
}
