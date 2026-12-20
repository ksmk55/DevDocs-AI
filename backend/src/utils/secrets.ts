const SECRET_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /AIza[0-9A-Za-z\-_]{20,}/g, replacement: '[REDACTED_GEMINI_KEY]' },
  { pattern: /sk-[0-9A-Za-z\-_]{20,}/g, replacement: '[REDACTED_API_KEY]' },
  { pattern: /ghp_[0-9A-Za-z]{20,}/g, replacement: '[REDACTED_GITHUB_TOKEN]' },
  { pattern: /github_pat_[0-9A-Za-z_]{20,}/g, replacement: '[REDACTED_GITHUB_PAT]' },
  {
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    pattern: /(mongodb(?:\+srv)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
    replacement: '$1[REDACTED_USER]:[REDACTED_PASSWORD]@',
  },
  {
    pattern: /\b(JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|GEMINI_API_KEY|OPENAI_API_KEY|AWS_SECRET_ACCESS_KEY|PASSWORD|SECRET_KEY)\s*=\s*[^\s\n]+/gi,
    replacement: '$1=[REDACTED]',
  },
];

export function redactSecrets(input: string): string {
  let output = input;
  for (const rule of SECRET_PATTERNS) {
    output = output.replace(rule.pattern, rule.replacement);
  }
  return output;
}

export function sanitizeLogMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const sensitiveKeys = new Set([
    'password',
    'passwordHash',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'cookie',
    'apiKey',
    'secret',
  ]);

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (sensitiveKeys.has(key)) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'string') {
      sanitized[key] = redactSecrets(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}
