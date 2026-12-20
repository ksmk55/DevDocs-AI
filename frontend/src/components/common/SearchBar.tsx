import { IconButton, InputAdornment, TextField, type TextFieldProps } from '@mui/material';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  fullWidth?: boolean;
  size?: TextFieldProps['size'];
  autoFocus?: boolean;
  ariaLabel?: string;
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  onSubmit,
  fullWidth = true,
  size = 'small',
  autoFocus = false,
  ariaLabel,
}: SearchBarProps) {
  return (
    <TextField
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && onSubmit) {
          e.preventDefault();
          onSubmit();
        }
      }}
      placeholder={placeholder}
      fullWidth={fullWidth}
      size={size}
      autoFocus={autoFocus}
      inputProps={{ 'aria-label': ariaLabel ?? placeholder }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Search size={16} />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <IconButton
              aria-label="Clear search"
              size="small"
              onClick={() => onChange('')}
              edge="end"
            >
              <X size={15} />
            </IconButton>
          </InputAdornment>
        ) : undefined,
      }}
    />
  );
}
