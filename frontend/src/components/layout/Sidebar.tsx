import {
  Box,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Activity,
  Bot,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  MessagesSquare,
  Search,
  Settings,
  UserCircle2,
  type LucideIcon,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { API_CONFIG } from '../../services/apiClient';
import { DevDocsBrand } from '../common/DevDocsBrand';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_TOKENS,
  SIDEBAR_WIDTH,
} from '../../theme/theme';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  path: string;
  matchPrefix: string[];
  icon: LucideIcon;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Dashboard', path: '/dashboard', matchPrefix: ['/dashboard'], icon: LayoutDashboard },
      { label: 'Projects', path: '/projects', matchPrefix: ['/projects'], icon: FolderKanban },
      { label: 'All Documents', path: '/documents', matchPrefix: ['/documents'], icon: FileText },
      { label: 'AI Assistant', path: '/assistant', matchPrefix: ['/assistant'], icon: Bot },
      { label: 'Search', path: '/search', matchPrefix: ['/search'], icon: Search },
    ],
  },
  {
    title: 'MANAGE',
    items: [
      {
        label: 'Conversations',
        path: '/conversations',
        matchPrefix: ['/conversations'],
        icon: MessagesSquare,
      },
      {
        label: 'GitHub Repositories',
        path: '/github',
        matchPrefix: ['/github'],
        icon: GitBranch,
        badge: 'P2',
      },
      { label: 'Activity', path: '/activity', matchPrefix: ['/activity'], icon: Activity },
    ],
  },
  {
    title: 'PREFERENCES',
    items: [
      {
        label: 'Settings',
        path: '/settings/preferences',
        matchPrefix: ['/settings', '/settings/preferences'],
        icon: Settings,
      },
      {
        label: 'Profile',
        path: '/settings/profile',
        matchPrefix: ['/settings/profile'],
        icon: UserCircle2,
      },
    ],
  },
];

function isPathActive(pathname: string, item: NavItem): boolean {
  if (item.path === '/settings/preferences') {
    return pathname === '/settings' || pathname === '/settings/preferences';
  }
  return item.matchPrefix.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavigate = (path: string) => {
    navigate(path);
    onCloseMobile();
  };

  const renderContent = (isCollapsed: boolean) => (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: SIDEBAR_TOKENS.background,
        color: SIDEBAR_TOKENS.textPrimary,
        borderRight: `1px solid ${SIDEBAR_TOKENS.border}`,
      }}
    >
      {/* Brand header */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent={isCollapsed ? 'center' : 'space-between'}
        sx={{ px: isCollapsed ? 1 : 2.25, height: 64, flexShrink: 0 }}
      >
        <Box
          component="button"
          type="button"
          aria-label="Go to dashboard"
          onClick={() => handleNavigate('/dashboard')}
          sx={{
            cursor: 'pointer',
            minWidth: 0,
            p: 0,
            border: 0,
            background: 'none',
            font: 'inherit',
            textAlign: 'left',
          }}
        >
          <DevDocsBrand
            inverse
            showWordmark={!isCollapsed}
            subtitle="Knowledge Platform"
            markSize={34}
            wordmarkSize="1.125rem"
          />
        </Box>

        {!isCollapsed && (
          <Tooltip title="Collapse sidebar">
            <IconButton
              aria-label="Collapse sidebar"
              onClick={onToggleCollapse}
              size="small"
              sx={{
                color: SIDEBAR_TOKENS.textSecondary,
                display: { xs: 'none', lg: 'inline-flex' },
                '&:hover': { backgroundColor: SIDEBAR_TOKENS.backgroundHover, color: '#FFFFFF' },
              }}
            >
              <ChevronsLeft size={18} />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      <Divider sx={{ borderColor: SIDEBAR_TOKENS.border }} />

      {/* Nav sections */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5, px: isCollapsed ? 1 : 1.5 }}>
        {NAV_SECTIONS.map((section, sIdx) => (
          <Box key={section.title} sx={{ mb: sIdx === NAV_SECTIONS.length - 1 ? 0 : 2 }}>
            {!isCollapsed && (
              <Typography
                variant="caption"
                sx={{
                  px: 1.25,
                  mb: 0.75,
                  display: 'block',
                  color: SIDEBAR_TOKENS.textMuted,
                  fontWeight: 700,
                  fontSize: '0.6875rem',
                  letterSpacing: '0.08em',
                }}
              >
                {section.title}
              </Typography>
            )}
            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isPathActive(location.pathname, item);

                const btn = (
                  <ListItemButton
                    key={item.path}
                    selected={active}
                    onClick={() => handleNavigate(item.path)}
                    sx={{
                      borderRadius: 1.75,
                      px: isCollapsed ? 1.25 : 1.5,
                      py: 0.9,
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      color: active ? '#F8FAFC' : SIDEBAR_TOKENS.textSecondary,
                      backgroundColor: active ? SIDEBAR_TOKENS.backgroundActive : 'transparent',
                      border: active
                        ? `1px solid ${alpha(SIDEBAR_TOKENS.accent, 0.45)}`
                        : '1px solid transparent',
                      '&:hover': {
                        backgroundColor: active
                          ? SIDEBAR_TOKENS.backgroundActive
                          : SIDEBAR_TOKENS.backgroundHover,
                        color: '#FFFFFF',
                      },
                      '&.Mui-selected': {
                        backgroundColor: SIDEBAR_TOKENS.backgroundActive,
                        '&:hover': {
                          backgroundColor: SIDEBAR_TOKENS.backgroundActive,
                        },
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: isCollapsed ? 0 : 34,
                        color: active ? SIDEBAR_TOKENS.accent : SIDEBAR_TOKENS.textSecondary,
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={18} />
                    </ListItemIcon>
                    {!isCollapsed && (
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{
                          fontSize: '0.84375rem',
                          fontWeight: active ? 600 : 500,
                          noWrap: true,
                        }}
                      />
                    )}
                    {!isCollapsed && item.badge && (
                      <Chip
                        label={item.badge}
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.625rem',
                          fontWeight: 700,
                          color: '#CBD5E1',
                          backgroundColor: 'rgba(148, 163, 184, 0.16)',
                          '& .MuiChip-label': { px: 0.75 },
                        }}
                      />
                    )}
                  </ListItemButton>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} title={item.label} placement="right">
                    {btn}
                  </Tooltip>
                ) : (
                  btn
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      {/* Footer collapse expand & Phase 1 badge */}
      <Divider sx={{ borderColor: SIDEBAR_TOKENS.border }} />
      <Box sx={{ p: isCollapsed ? 1 : 1.75 }}>
        {isCollapsed ? (
          <Tooltip title="Expand sidebar" placement="right">
            <IconButton
              aria-label="Expand sidebar"
              onClick={onToggleCollapse}
              sx={{
                width: '100%',
                color: SIDEBAR_TOKENS.textSecondary,
                '&:hover': { backgroundColor: SIDEBAR_TOKENS.backgroundHover, color: '#FFFFFF' },
              }}
            >
              <ChevronsRight size={18} />
            </IconButton>
          </Tooltip>
        ) : (
          <Box
            sx={{
              p: 1.5,
              borderRadius: 2.5,
              backgroundColor: 'rgba(34, 211, 238, 0.10)',
              border: '1px solid rgba(34, 211, 238, 0.24)',
            }}
          >
            <Typography variant="caption" sx={{ color: '#C7D2FE', fontWeight: 700, display: 'block' }}>
              {API_CONFIG.useMockServices ? 'Phase 1 — Interactive Demo' : 'DevDocs AI — MongoDB RAG'}
            </Typography>
            <Typography variant="caption" sx={{ color: SIDEBAR_TOKENS.textSecondary, display: 'block', mt: 0.25 }}>
              {API_CONFIG.useMockServices
                ? 'Local mock data & simulated indexing.'
                : 'MongoDB persistence & grounded Gemini RAG.'}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );

  const desktopWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH;

  return (
    <Box
      component="nav"
      aria-label="Primary navigation"
      sx={{ width: { lg: desktopWidth }, flexShrink: { lg: 0 }, transition: 'width 0.18s ease' }}
    >
      {/* Mobile / Tablet Drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onCloseMobile}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': {
            width: SIDEBAR_WIDTH,
            boxSizing: 'border-box',
            border: 'none',
          },
        }}
      >
        {renderContent(false)}
      </Drawer>

      {/* Desktop Permanent Drawer */}
      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: 'none', lg: 'block' },
          '& .MuiDrawer-paper': {
            width: desktopWidth,
            boxSizing: 'border-box',
            border: 'none',
            transition: 'width 0.18s ease',
            overflowX: 'hidden',
          },
        }}
      >
        {renderContent(collapsed)}
      </Drawer>
    </Box>
  );
}
