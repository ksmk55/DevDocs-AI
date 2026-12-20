import { createTheme, alpha, type Theme } from '@mui/material/styles';
import type { ThemeMode } from '../types';

export const SIDEBAR_WIDTH = 264;
export const SIDEBAR_COLLAPSED_WIDTH = 76;
export const HEADER_HEIGHT = 64;

export const SIDEBAR_TOKENS = {
  background: '#0F172A',
  backgroundHover: 'rgba(148, 163, 184, 0.08)',
  backgroundActive: 'rgba(34, 211, 238, 0.12)',
  border: 'rgba(148, 163, 184, 0.14)',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  accent: '#22D3EE',
};

export function createAppTheme(mode: ThemeMode): Theme {
  const isDark = mode === 'dark';

  const primaryMain = isDark ? '#22D3EE' : '#0E7490';
  const primaryLight = isDark ? '#67E8F9' : '#22D3EE';
  const primaryDark = isDark ? '#06B6D4' : '#07566B';

  const bgDefault = isDark ? '#0A1020' : '#F5F7FA';
  const bgPaper = isDark ? '#111B2D' : '#FFFFFF';
  const bgSubtle = isDark ? '#172338' : '#F1F5F9';

  const textPrimary = isDark ? '#F1F5F9' : '#111827';
  const textSecondary = isDark ? '#A5B4C7' : '#64748B';
  const dividerColor = isDark ? 'rgba(148, 163, 184, 0.14)' : '#E5EAF0';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: primaryMain,
        light: primaryLight,
        dark: primaryDark,
        contrastText: isDark ? '#083344' : '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#67E8F9' : '#0E7490',
        light: '#67E8F9',
        dark: '#0E7490',
      },
      success: {
        main: '#10B981',
        light: '#34D399',
        dark: '#059669',
      },
      warning: {
        main: '#F59E0B',
        light: '#FBBF24',
        dark: '#D97706',
      },
      error: {
        main: '#EF4444',
        light: '#F87171',
        dark: '#DC2626',
      },
      info: {
        main: '#3B82F6',
        light: '#60A5FA',
        dark: '#2563EB',
      },
      background: {
        default: bgDefault,
        paper: bgPaper,
      },
      text: {
        primary: textPrimary,
        secondary: textSecondary,
      },
      divider: dividerColor,
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      h1: { fontSize: '2.125rem', fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.15 },
      h2: { fontSize: '1.625rem', fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1.2 },
      h3: { fontSize: '1.375rem', fontWeight: 650, letterSpacing: '-0.025em', lineHeight: 1.3 },
      h4: { fontSize: '1.125rem', fontWeight: 650, letterSpacing: '-0.02em', lineHeight: 1.35 },
      h5: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.4 },
      h6: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.4 },
      body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
      body2: { fontSize: '0.84375rem', lineHeight: 1.55 },
      caption: { fontSize: '0.75rem', lineHeight: 1.4 },
      button: { textTransform: 'none', fontWeight: 500, letterSpacing: '-0.005em' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: bgDefault,
            color: textPrimary,
            scrollbarWidth: 'thin',
            transition: 'background-color 180ms ease, color 180ms ease',
          },
          code: {
            fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
          },
          pre: {
            fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            border: `1px solid ${dividerColor}`,
            backgroundImage: 'none',
            backgroundColor: bgPaper,
            boxShadow: isDark
              ? '0 1px 2px rgba(0, 0, 0, 0.2)'
              : '0 1px 2px rgba(15, 23, 42, 0.025), 0 8px 24px rgba(15, 23, 42, 0.025)',
            transition: 'border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease',
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 40,
            borderRadius: 9,
            fontWeight: 600,
            boxShadow: 'none',
            transition: 'background-color 150ms ease, border-color 150ms ease, transform 150ms ease',
            '&:focus-visible': {
              outline: `3px solid ${alpha(primaryMain, 0.3)}`,
              outlineOffset: 2,
            },
            '&:active': {
              transform: 'translateY(1px)',
            },
          },
          containedPrimary: {
            '&:hover': {
              backgroundColor: primaryDark,
            },
          },
          outlined: {
            borderColor: dividerColor,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            fontWeight: 500,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: isDark ? alpha('#0F172A', 0.45) : '#FFFFFF',
            '&.Mui-focused fieldset': {
              borderWidth: 1.5,
            },
            '& fieldset': {
              borderColor: dividerColor,
            },
            '&:hover fieldset': {
              borderColor: isDark ? 'rgba(148, 163, 184, 0.35)' : '#CBD5E1',
            },
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            backgroundColor: bgSubtle,
            '& .MuiTableCell-head': {
              fontWeight: 600,
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: textSecondary,
              borderBottom: `1px solid ${dividerColor}`,
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${dividerColor}`,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            border: `1px solid ${dividerColor}`,
            borderRadius: 16,
            boxShadow: isDark
              ? '0 24px 64px rgba(0, 0, 0, 0.42)'
              : '0 24px 64px rgba(15, 23, 42, 0.18)',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            border: `1px solid ${dividerColor}`,
            borderRadius: 12,
            boxShadow: isDark
              ? '0 16px 40px rgba(0, 0, 0, 0.32)'
              : '0 16px 40px rgba(15, 23, 42, 0.1)',
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 6,
            fontSize: '0.75rem',
            backgroundColor: isDark ? '#1E293B' : '#0F172A',
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            minHeight: 44,
          },
        },
      },
      MuiCardActionArea: {
        styleOverrides: {
          focusHighlight: {
            opacity: 0.04,
          },
        },
      },
    },
  });
}
