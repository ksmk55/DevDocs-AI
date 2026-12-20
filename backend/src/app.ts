import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { isDatabaseHealthy } from './config/database.js';
import { env, getActiveEmbeddingConfig, getAllowedOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/authRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    const dbConnected = isDatabaseHealthy();
    const embedConfig = getActiveEmbeddingConfig();
    res.status(dbConnected ? 200 : 503).json({
      data: {
        status: dbConnected ? 'ok' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        vectorMode: env.USE_ATLAS_VECTOR_SEARCH ? 'atlas_vector_search' : 'mongodb_cosine_local',
        aiProvider: env.AI_PRIMARY_PROVIDER,
        embeddingModel: embedConfig.model,
        embeddingDimension: embedConfig.dimension,
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api', workspaceRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
