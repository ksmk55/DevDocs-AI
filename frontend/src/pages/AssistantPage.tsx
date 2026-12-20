import { Box, Button } from '@mui/material';
import { History } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { AssistantWorkspace } from '../components/assistant/AssistantWorkspace';
import { StatusBadge } from '../components/common/StatusBadge';
import { PageHeader } from '../components/layout/PageHeader';
import { API_CONFIG } from '../services/apiClient';

export function AssistantPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();

  return (
    <Box>
      <PageHeader
        title="AI Documentation Assistant"
        subtitle={
          API_CONFIG.useMockServices
            ? 'Ask technical questions scoped to a project. Phase 1 uses local mock chunk matching and grounded sample citations.'
            : 'Ask technical questions grounded in MongoDB vector retrieval with verified source citations.'
        }
        badge={
          <StatusBadge
            status={API_CONFIG.useMockServices ? 'demo' : 'success'}
            label={API_CONFIG.useMockServices ? 'Mock RAG Grounding' : 'Grounded RAG Pipeline'}
          />
        }
        actions={
          <Button
            variant="outlined"
            startIcon={<History size={16} />}
            onClick={() => navigate('/conversations')}
          >
            All Conversations
          </Button>
        }
      />

      <AssistantWorkspace initialConversationId={conversationId} />
    </Box>
  );
}
