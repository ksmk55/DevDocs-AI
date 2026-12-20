import { Box, Container } from '@mui/material';
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { settingsService } from '../../services/settingsService';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const [collapsed, setCollapsed] = useState<boolean>(
    () => settingsService.getSettings().sidebarCollapsed
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleToggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    void settingsService.updateSettings({ sidebarCollapsed: next });
  };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: 'background.default',
      }}
    >
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: 'absolute',
          left: -9999,
          top: 0,
          zIndex: 2000,
          p: 1.5,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          borderRadius: 1,
          '&:focus': { left: 16, top: 16 },
        }}
      >
        Skip to main content
      </Box>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Header onOpenMobileNav={() => setMobileOpen(true)} />

        <Box
          id="main-content"
          component="main"
          sx={{
            flex: 1,
            py: { xs: 2.5, md: 3.5 },
            px: { xs: 2, sm: 3, xl: 4 },
          }}
        >
          <Container maxWidth="xl" disableGutters>
            <Outlet />
          </Container>
        </Box>
      </Box>
    </Box>
  );
}
