import {
  Box,
  Chip,
  IconButton,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from '@mui/material';
import { Download, Eye, FileCode2, FileText, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { API_CONFIG } from '../../services/apiClient';
import { documentService } from '../../services/documentService';
import type { DocumentRecord, Project } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export type DocumentSortField = 'uploadedAt' | 'filename' | 'sizeBytes' | 'chunkCount';

interface DocumentTableProps {
  documents: DocumentRecord[];
  projects: Project[];
  showProjectColumn?: boolean;
  sortBy: DocumentSortField;
  sortOrder: 'asc' | 'desc';
  onSortChange: (field: DocumentSortField) => void;
  onView: (doc: DocumentRecord) => void;
  onReprocess: (doc: DocumentRecord) => void;
  onDelete: (doc: DocumentRecord) => void;
  reprocessingId?: string | null;
}

export function DocumentTable({
  documents,
  projects,
  showProjectColumn = true,
  sortBy,
  sortOrder,
  onSortChange,
  onView,
  onReprocess,
  onDelete,
  reprocessingId,
}: DocumentTableProps) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(8);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const paginated = documents.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const renderTypeBadge = (fileType: DocumentRecord['fileType']) => {
    const label = fileType.toUpperCase();
    return (
      <Chip
        size="small"
        variant="outlined"
        icon={fileType === 'md' ? <FileCode2 size={13} /> : <FileText size={13} />}
        label={label}
        sx={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.7rem',
          fontWeight: 600,
          height: 22,
        }}
      />
    );
  };

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
      <TableContainer>
        <Table size="medium" aria-label="Documents table" sx={{ minWidth: 760 }}>
          <TableHead>
            <TableRow>
              <TableCell>
                <TableSortLabel
                  active={sortBy === 'filename'}
                  direction={sortBy === 'filename' ? sortOrder : 'asc'}
                  onClick={() => onSortChange('filename')}
                >
                  Filename
                </TableSortLabel>
              </TableCell>
              <TableCell>Type</TableCell>
              {showProjectColumn && <TableCell>Project</TableCell>}
              <TableCell>
                <TableSortLabel
                  active={sortBy === 'sizeBytes'}
                  direction={sortBy === 'sizeBytes' ? sortOrder : 'desc'}
                  onClick={() => onSortChange('sizeBytes')}
                >
                  Size
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortBy === 'uploadedAt'}
                  direction={sortBy === 'uploadedAt' ? sortOrder : 'desc'}
                  onClick={() => onSortChange('uploadedAt')}
                >
                  Uploaded
                </TableSortLabel>
              </TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortBy === 'chunkCount'}
                  direction={sortBy === 'chunkCount' ? sortOrder : 'desc'}
                  onClick={() => onSortChange('chunkCount')}
                >
                  Chunks
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginated.map((doc) => {
              const project = projectMap.get(doc.projectId);
              const isBusy = reprocessingId === doc.id;

              return (
                <TableRow key={doc.id} hover>
                  <TableCell sx={{ maxWidth: 260 }}>
                    <Link
                      component={RouterLink}
                      to={`/documents/${doc.id}`}
                      underline="hover"
                      color="text.primary"
                      sx={{ fontWeight: 600, display: 'block' }}
                      noWrap
                    >
                      {doc.filename}
                    </Link>
                    {doc.errorMessage && (
                      <Typography variant="caption" color="error.main" noWrap sx={{ display: 'block' }}>
                        {doc.errorMessage}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{renderTypeBadge(doc.fileType)}</TableCell>
                  {showProjectColumn && (
                    <TableCell>
                      {project ? (
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Box
                            sx={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              backgroundColor: project.color,
                              flexShrink: 0,
                            }}
                          />
                          <Link
                            component={RouterLink}
                            to={`/projects/${project.id}`}
                            underline="hover"
                            color="text.secondary"
                            variant="body2"
                            noWrap
                          >
                            {project.name}
                          </Link>
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Unknown project
                        </Typography>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {formatBytes(doc.sizeBytes)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {formatDate(doc.uploadedAt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={doc.status} />
                  </TableCell>
                  <TableCell align="right">
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      sx={{ fontFamily: '"JetBrains Mono", monospace' }}
                    >
                      {doc.chunkCount}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                      <Tooltip title="View details">
                        <IconButton
                          aria-label={`View ${doc.filename}`}
                          size="small"
                          onClick={() => onView(doc)}
                        >
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip
                        title={
                          API_CONFIG.useMockServices
                            ? 'Reprocess demo document'
                            : 'Reprocess document'
                        }
                      >
                        <IconButton
                          aria-label={`Reprocess ${doc.filename}`}
                          size="small"
                          disabled={isBusy}
                          onClick={() => onReprocess(doc)}
                        >
                          <RefreshCw size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip
                        title={
                          API_CONFIG.useMockServices
                            ? 'Download local demo content'
                            : 'Download source file'
                        }
                      >
                        <IconButton
                          aria-label={`Download ${doc.filename}`}
                          size="small"
                          onClick={() => void documentService.downloadDocument(doc)}
                        >
                          <Download size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete document">
                        <IconButton
                          aria-label={`Delete ${doc.filename}`}
                          size="small"
                          color="error"
                          onClick={() => onDelete(doc)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={documents.length}
        page={Math.min(page, Math.max(0, Math.ceil(documents.length / rowsPerPage) - 1))}
        onPageChange={(_e, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10));
          setPage(0);
        }}
        rowsPerPageOptions={[5, 8, 15, 25]}
      />
    </Paper>
  );
}
