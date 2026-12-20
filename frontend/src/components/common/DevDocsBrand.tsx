import { Box, Stack, Typography } from '@mui/material';

interface DevDocsBrandProps {
  inverse?: boolean;
  showWordmark?: boolean;
  subtitle?: string;
  markSize?: number;
  wordmarkSize?: number | string;
}

export function DevDocsBrand({
  inverse = false,
  showWordmark = true,
  subtitle,
  markSize = 36,
  wordmarkSize = '1.25rem',
}: DevDocsBrandProps) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
      <Box
        component="img"
        src={inverse ? '/devdocs-mark-inverse.svg' : '/devdocs-mark.svg'}
        alt={showWordmark ? '' : 'DevDocs AI'}
        sx={{ width: markSize, height: markSize, flexShrink: 0 }}
      />
      {showWordmark && (
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="div"
            sx={{
              color: inverse ? '#FFFFFF' : 'text.primary',
              fontSize: wordmarkSize,
              fontWeight: 700,
              letterSpacing: '-0.04em',
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
            }}
          >
            DevDocs{' '}
            <Box
              component="span"
              sx={{
                color: inverse ? '#22D3EE' : '#0E7490',
                fontFamily: '"JetBrains Mono", monospace',
                fontWeight: 500,
                letterSpacing: '-0.06em',
              }}
            >
              AI
            </Box>
          </Typography>
          {subtitle && (
            <Typography
              variant="caption"
              sx={{
                color: inverse ? 'rgba(255,255,255,0.64)' : 'text.secondary',
                fontSize: '0.6875rem',
                lineHeight: 1.2,
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
      )}
    </Stack>
  );
}
