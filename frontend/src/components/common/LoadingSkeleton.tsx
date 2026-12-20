import { Box, Card, CardContent, Grid2, Skeleton, Stack } from '@mui/material';

interface LoadingSkeletonProps {
  variant?: 'cards' | 'table' | 'detail' | 'chat';
  count?: number;
}

export function LoadingSkeleton({ variant = 'cards', count = 3 }: LoadingSkeletonProps) {
  if (variant === 'table') {
    return (
      <Card>
        <CardContent sx={{ p: 2 }}>
          <Stack spacing={1.5}>
            <Skeleton variant="rounded" height={40} />
            {Array.from({ length: count }).map((_, idx) => (
              <Skeleton key={idx} variant="rounded" height={52} />
            ))}
          </Stack>
        </CardContent>
      </Card>
    );
  }

  if (variant === 'detail') {
    return (
      <Stack spacing={2.5}>
        <Skeleton variant="rounded" height={110} />
        <Grid2 container spacing={2.5}>
          <Grid2 size={{ xs: 12, md: 5 }}>
            <Skeleton variant="rounded" height={320} />
          </Grid2>
          <Grid2 size={{ xs: 12, md: 7 }}>
            <Skeleton variant="rounded" height={320} />
          </Grid2>
        </Grid2>
      </Stack>
    );
  }

  if (variant === 'chat') {
    return (
      <Stack spacing={2}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Skeleton variant="rounded" width="45%" height={56} />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
          <Skeleton variant="rounded" width="75%" height={140} />
        </Box>
      </Stack>
    );
  }

  return (
    <Grid2 container spacing={2.5}>
      {Array.from({ length: count }).map((_, idx) => (
        <Grid2 key={idx} size={{ xs: 12, sm: 6, lg: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <Skeleton variant="rounded" width="45%" height={24} />
                <Skeleton variant="text" width="90%" />
                <Skeleton variant="text" width="70%" />
                <Skeleton variant="rounded" height={34} />
              </Stack>
            </CardContent>
          </Card>
        </Grid2>
      ))}
    </Grid2>
  );
}
