import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItemButton,
  Popover,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Bell, CheckCheck, Info, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardService } from '../../services/dashboardService';
import { formatRelativeTime } from '../../utils/formatters';
import { queryKeys } from '../../utils/queryKeys';

export function NotificationMenu() {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => dashboardService.listNotifications(),
  });

  const markReadMutation = useMutation({
    mutationFn: () => dashboardService.markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const renderIcon = (type: string) => {
    if (type === 'error') return <AlertCircle size={16} color="#EF4444" />;
    if (type === 'success') return <Sparkles size={16} color="#10B981" />;
    return <Info size={16} color="#3B82F6" />;
  };

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton
          aria-label="Open notifications"
          onClick={(e) => setAnchorEl(e.currentTarget)}
          size="small"
          sx={{
            '&:hover': { backgroundColor: 'action.hover' },
          }}
        >
          <Badge badgeContent={unreadCount} color="primary">
            <Bell size={18} />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: (theme) => ({
              width: 360,
              maxWidth: '92vw',
              mt: 1,
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 2.5,
            }),
          },
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5 }}>
          <Typography variant="h6">Notifications</Typography>
          {unreadCount > 0 && (
            <Button
              size="small"
              startIcon={<CheckCheck size={14} />}
              onClick={() => markReadMutation.mutate()}
            >
              Mark all read
            </Button>
          )}
        </Stack>
        <Divider />
        <List disablePadding sx={{ maxHeight: 340, overflowY: 'auto' }}>
          {notifications.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No notifications yet.
              </Typography>
            </Box>
          ) : (
            notifications.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={() => {
                  setAnchorEl(null);
                  if (item.link) navigate(item.link);
                }}
                sx={{
                  alignItems: 'flex-start',
                  gap: 1.5,
                  py: 1.5,
                  px: 2,
                  backgroundColor: item.read ? 'transparent' : 'action.hover',
                }}
              >
                <Box sx={{ mt: 0.3 }}>{renderIcon(item.type)}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                      {formatRelativeTime(item.timestamp)}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.3 }}>
                    {item.message}
                  </Typography>
                </Box>
              </ListItemButton>
            ))
          )}
        </List>
      </Popover>
    </>
  );
}
