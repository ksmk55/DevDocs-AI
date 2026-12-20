import { Box, Button, Stack } from '@mui/material';
import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

interface FilterBarProps {
  children: ReactNode;
  onReset?: () => void;
  hasActiveFilters?: boolean;
  actions?: ReactNode;
}

export function FilterBar({
  children,
  onReset,
  hasActiveFilters = false,
  actions,
}: FilterBarProps) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={1.5}
      alignItems={{ xs: 'stretch', md: 'center' }}
      justifyContent="space-between"
      sx={{
        mb: 2.5,
        p: { xs: 1.5, sm: 2 },
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2.5,
        backgroundColor: 'background.paper',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        sx={{
          flex: 1,
          flexWrap: 'wrap',
          '& > *': { maxWidth: '100%' },
        }}
      >
        {children}
        {onReset && hasActiveFilters && (
          <Button
            size="small"
            variant="text"
            color="inherit"
            startIcon={<RotateCcw size={14} />}
            onClick={onReset}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, color: 'text.secondary' }}
          >
            Reset filters
          </Button>
        )}
      </Stack>
      {actions && <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>{actions}</Box>}
    </Stack>
  );
}
