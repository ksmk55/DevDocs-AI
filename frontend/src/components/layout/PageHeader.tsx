import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  hideBreadcrumbs?: boolean;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
  breadcrumbs,
  hideBreadcrumbs = false,
}: PageHeaderProps) {
  return (
    <Box
      sx={{
        mb: { xs: 2.5, md: 3.5 },
        pb: { xs: 2, md: 2.5 },
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      {!hideBreadcrumbs && <Breadcrumbs items={breadcrumbs} />}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', lg: 'center' }}
        spacing={{ xs: 1.5, md: 2.5 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap">
            <Typography
              variant="h2"
              component="h1"
              sx={{ fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2rem' } }}
            >
              {title}
            </Typography>
            {badge}
          </Stack>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && (
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            sx={{ width: { xs: '100%', lg: 'auto' }, '& > *': { maxWidth: '100%' } }}
          >
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
