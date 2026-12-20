import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useThemeMode } from '../../context/ThemeContext';

SyntaxHighlighter.registerLanguage('typescript', typescript);
SyntaxHighlighter.registerLanguage('ts', typescript);
SyntaxHighlighter.registerLanguage('javascript', javascript);
SyntaxHighlighter.registerLanguage('js', javascript);
SyntaxHighlighter.registerLanguage('tsx', tsx);
SyntaxHighlighter.registerLanguage('jsx', jsx);
SyntaxHighlighter.registerLanguage('json', json);
SyntaxHighlighter.registerLanguage('bash', bash);
SyntaxHighlighter.registerLanguage('sh', bash);
SyntaxHighlighter.registerLanguage('yaml', yaml);
SyntaxHighlighter.registerLanguage('yml', yaml);
SyntaxHighlighter.registerLanguage('markdown', markdown);
SyntaxHighlighter.registerLanguage('md', markdown);
SyntaxHighlighter.registerLanguage('python', python);
SyntaxHighlighter.registerLanguage('go', go);
SyntaxHighlighter.registerLanguage('css', css);
SyntaxHighlighter.registerLanguage('sql', sql);

interface CodeBlockProps {
  code: string;
  language?: string;
  wrapLines?: boolean;
}

export function CodeBlock({ code, language = 'typescript', wrapLines = false }: CodeBlockProps) {
  const { mode } = useThemeMode();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Box
      sx={(theme) => ({
        borderRadius: 2,
        overflow: 'hidden',
        my: 1.5,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: mode === 'dark' ? '#0D1117' : '#F8FAFC',
      })}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={(theme) => ({
          px: 1.5,
          py: 0.75,
          borderBottom: `1px solid ${theme.palette.divider}`,
          backgroundColor: mode === 'dark' ? '#161B22' : '#F1F5F9',
        })}
      >
        <Typography
          variant="caption"
          sx={{
            fontFamily: '"JetBrains Mono", monospace',
            fontWeight: 600,
            textTransform: 'lowercase',
            color: 'text.secondary',
          }}
        >
          {language}
        </Typography>
        <Tooltip title={copied ? 'Copied' : 'Copy code'}>
          <IconButton aria-label="Copy code snippet" size="small" onClick={handleCopy}>
            {copied ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
          </IconButton>
        </Tooltip>
      </Stack>
      <SyntaxHighlighter
        language={language}
        style={mode === 'dark' ? oneDark : oneLight}
        wrapLongLines={wrapLines}
        customStyle={{
          margin: 0,
          padding: '12px 14px',
          fontSize: '0.8125rem',
          lineHeight: 1.55,
          background: 'transparent',
        }}
      >
        {code.trimEnd()}
      </SyntaxHighlighter>
    </Box>
  );
}
