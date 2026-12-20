import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { DEMO_ACCOUNT_CREDENTIALS } from '../../mock/users';
import { API_CONFIG } from '../../services/apiClient';
import { DevDocsBrand } from '../../components/common/DevDocsBrand';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, loginDemo } = useAuth();
  const { mode, toggleTheme } = useThemeMode();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: DEMO_ACCOUNT_CREDENTIALS.email,
      password: DEMO_ACCOUNT_CREDENTIALS.password,
    },
  });

  const onSubmit = async (values: LoginValues) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      await login(values);
      setSuccessMessage('Signed in successfully. Redirecting...');
      showToast(
        API_CONFIG.useMockServices
          ? 'Welcome back to DevDocs AI (Demo Mode)'
          : 'Signed in to DevDocs AI',
        'success'
      );
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoAccess = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await loginDemo();
      setSuccessMessage('Signed in with demo account. Redirecting...');
      showToast('Signed in as Alex Mercer', 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        py: 4,
        backgroundColor: 'background.default',
        backgroundImage:
          mode === 'dark'
            ? 'radial-gradient(ellipse at 50% 0%, rgba(34, 211, 238, 0.08), transparent 55%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(34, 211, 238, 0.12), transparent 55%)',
        position: 'relative',
      }}
    >
      <Box sx={{ position: 'absolute', top: 20, right: 20 }}>
        <Tooltip title={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
          <IconButton aria-label="Toggle color theme" onClick={toggleTheme}>
            {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </IconButton>
        </Tooltip>
      </Box>

      <Stack alignItems="center" spacing={1.5} sx={{ mb: 3.5, textAlign: 'center' }}>
        <DevDocsBrand inverse={mode === 'dark'} markSize={44} wordmarkSize="1.375rem" />
        <Typography variant="h2" sx={{ mt: 1 }}>
          Sign in to DevDocs AI
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 440 }}>
          Developer knowledge platform for indexing docs, searching technical architecture, and
          asking grounded AI questions.
        </Typography>
      </Stack>

      <Card sx={{ width: '100%', maxWidth: 480, borderRadius: 4 }}>
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Alert
            severity="info"
            variant="outlined"
            icon={<Lock size={16} />}
            sx={{ mb: 2.5 }}
          >
            {API_CONFIG.useMockServices ? (
              <>
                <strong>Phase 1 Demo Auth:</strong> Client-side simulation only. Real JWT &
                HttpOnly cookie authentication activates in Phase 2.
              </>
            ) : (
              <>
                <strong>Secure Session Auth:</strong> Authenticated via HttpOnly JWT cookies,
                bcrypt verification, and CSRF token protection.
              </>
            )}
          </Alert>

          <Box
            sx={(theme) => ({
              p: 1.75,
              mb: 2.5,
              borderRadius: 2,
              border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
              backgroundColor: alpha(theme.palette.primary.main, 0.05),
            })}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="primary.main">
                DEMO DEVELOPER ACCOUNT
              </Typography>
              <Chip size="small" label="Instant Access" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Email: <code>{DEMO_ACCOUNT_CREDENTIALS.email}</code>
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
              Password: <code>{DEMO_ACCOUNT_CREDENTIALS.password}</code>
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button
                fullWidth
                variant="contained"
                onClick={handleDemoAccess}
                disabled={submitting}
              >
                Continue as Demo Developer
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setValue('email', DEMO_ACCOUNT_CREDENTIALS.email);
                  setValue('password', DEMO_ACCOUNT_CREDENTIALS.password);
                }}
                disabled={submitting}
              >
                Fill
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ my: 2 }}>
            <Typography variant="caption" color="text.secondary">
              or sign in with form
            </Typography>
          </Divider>

          {errorMessage && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage}
            </Alert>
          )}
          {successMessage && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {successMessage}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2}>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email Address"
                    type="email"
                    autoComplete="email"
                    fullWidth
                    required
                    error={Boolean(errors.email)}
                    helperText={errors.email?.message}
                  />
                )}
              />

              <Controller
                name="password"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    fullWidth
                    required
                    error={Boolean(errors.password)}
                    helperText={errors.password?.message}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword((v) => !v)}
                            edge="end"
                            size="small"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                )}
              />

              <Button
                type="submit"
                variant="outlined"
                size="large"
                fullWidth
                disabled={submitting}
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: 2.5 }}>
            Need a demo workspace profile?{' '}
            <Link component={RouterLink} to="/register" fontWeight={600}>
              Create account
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
