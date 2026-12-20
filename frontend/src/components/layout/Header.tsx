import {
  AppBar,
  Avatar,
  Box,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { LogOut, Menu as MenuIcon, Moon, Search, Settings, Sun, UserCircle2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeContext';
import { API_CONFIG } from '../../services/apiClient';
import { HEADER_HEIGHT } from '../../theme/theme';
import { NotificationMenu } from '../common/NotificationMenu';

interface HeaderProps {
  onOpenMobileNav: () => void;
}

export function Header({ onOpenMobileNav }: HeaderProps) {
  const { user, logout } = useAuth();
  const { mode, toggleTheme } = useThemeMode();
  const navigate = useNavigate();
  const [globalQuery, setGlobalQuery] = useState('');
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = globalQuery.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setMenuAnchor(null);
    await logout();
    navigate('/login');
  };

  return (
    <AppBar
      position="sticky"
      color="inherit"
      elevation={0}
      sx={(theme) => ({
        height: HEADER_HEIGHT,
        justifyContent: 'center',
        borderBottom: `1px solid ${theme.palette.divider}`,
        backgroundColor:
          theme.palette.mode === 'dark'
            ? 'rgba(17, 27, 45, 0.9)'
            : 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(16px)',
        zIndex: theme.zIndex.appBar,
      })}
    >
      <Toolbar
        sx={{
          gap: { xs: 1, sm: 1.5 },
          minHeight: `${HEADER_HEIGHT}px !important`,
          px: { xs: 1.5, sm: 2.5, lg: 3 },
        }}
      >
        <IconButton
          aria-label="Open navigation menu"
          edge="start"
          onClick={onOpenMobileNav}
          sx={{ display: { lg: 'none' } }}
        >
          <MenuIcon size={20} />
        </IconButton>

        {/* Global Search */}
        <Box
          component="form"
          onSubmit={handleSearchSubmit}
          sx={{ flex: 1, maxWidth: 560 }}
        >
          <TextField
            inputRef={searchInputRef}
            size="small"
            fullWidth
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search documentation... (Ctrl+K)"
            inputProps={{ 'aria-label': 'Global documentation search' }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <Chip
                    label="Ctrl K"
                    size="small"
                    variant="outlined"
                    sx={{
                      display: { xs: 'none', sm: 'inline-flex' },
                      height: 20,
                      fontSize: '0.6875rem',
                      fontFamily: '"JetBrains Mono", monospace',
                    }}
                  />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box sx={{ flex: 1, display: { xs: 'none', md: 'block' } }} />

        <Stack direction="row" alignItems="center" spacing={{ xs: 0.25, sm: 0.75 }}>
          <Chip
            size="small"
            label={API_CONFIG.useMockServices ? 'Demo Data' : 'MongoDB Live'}
            color={API_CONFIG.useMockServices ? 'primary' : 'success'}
            variant="outlined"
            sx={{ display: { xs: 'none', sm: 'inline-flex' }, fontWeight: 600 }}
          />

          <NotificationMenu />

          <Tooltip title={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
            <IconButton
              aria-label={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              onClick={toggleTheme}
              size="small"
            >
              {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Account menu">
            <IconButton
              aria-label="Open user menu"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              size="small"
              sx={{ ml: 0.5 }}
            >
              <Avatar
                sx={{
                  width: 32,
                  height: 32,
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                }}
              >
                {user?.avatarInitials ?? 'AM'}
              </Avatar>
            </IconButton>
          </Tooltip>
        </Stack>

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          slotProps={{
            paper: {
              sx: { width: 230, mt: 1 },
            },
          }}
        >
          <Box sx={{ px: 2, py: 1.25 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.name ?? 'Demo User'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {user?.email ?? 'alex.mercer@devdocs.dev'}
            </Typography>
          </Box>
          <Divider />
          <MenuItem
            onClick={() => {
              setMenuAnchor(null);
              navigate('/settings/profile');
            }}
          >
            <ListItemIcon>
              <UserCircle2 size={16} />
            </ListItemIcon>
            Profile
          </MenuItem>
          <MenuItem
            onClick={() => {
              setMenuAnchor(null);
              navigate('/settings/preferences');
            }}
          >
            <ListItemIcon>
              <Settings size={16} />
            </ListItemIcon>
            Preferences
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
            <ListItemIcon sx={{ color: 'error.main' }}>
              <LogOut size={16} />
            </ListItemIcon>
            Sign out
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
