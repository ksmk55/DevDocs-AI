import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { getActiveEmbeddingConfig } from '../config/env.js';
import { chunkDocumentText } from '../document-processing/chunkText.js';
import { getEmbeddingProvider } from '../embeddings/embeddingProvider.js';
import { PIPELINE_STAGES } from '../jobs/documentPipeline.js';
import { AppSettingsModel } from '../models/AppSettings.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { ProjectModel } from '../models/Project.js';
import { UserModel } from '../models/User.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { logger } from '../utils/logger.js';

export async function ensureDemoWorkspaceSeeded(): Promise<void> {
  const demoEmail = 'alex.mercer@devdocs.dev';
  let user = await UserModel.findOne({ email: demoEmail });

  if (!user) {
    const passwordHash = await bcrypt.hash('DemoUser123!', 12);
    user = await UserModel.create({
      email: demoEmail,
      passwordHash,
      name: 'Alex Mercer',
      title: 'Senior Backend Architect',
      company: 'DevDocs AI',
      avatarInitials: 'AM',
      isDemo: true,
    });
    await AppSettingsModel.create({ ownerId: user._id });
    logger.info('Seeded demo user account', { email: demoEmail });
  }

  const existingProjects = await ProjectModel.countDocuments({ ownerId: user._id });
  if (existingProjects === 0) {
    const project = await ProjectModel.create({
      ownerId: user._id,
      name: 'DevDocs Core Architecture',
      description:
        'MongoDB schema, JWT HttpOnly cookie auth, CSRF protection, and Gemini RAG grounding specs.',
      color: '#4F46E5',
      icon: 'layers',
      defaultChunkSize: 512,
      defaultOverlap: 64,
    });

    await AppSettingsModel.findOneAndUpdate(
      { ownerId: user._id },
      { $set: { defaultProjectId: project._id.toString() } },
      { upsert: true }
    );

    const sampleDocs = [
      {
        filename: 'architecture-overview.md',
        content: `# DevDocs Core API Architecture

## System Overview
DevDocs AI runs on Node.js 22 LTS and Express.js with strict TypeScript. Persistence uses MongoDB via Mongoose ODM for users, projects, documents, chunks, conversations, and processing jobs.

## RAG & Vector Search
Documents are split into overlapping semantic chunks and embedded with Google Gemini into 768-dimension vectors stored inside MongoDB DocumentChunk records.`,
      },
      {
        filename: 'authentication-jwt.md',
        content: `# Authentication & Security

## Registration & Login
POST /api/auth/register hashes passwords with bcrypt (cost factor 12). POST /api/auth/login verifies credentials and issues a 15-minute JWT access token in an HttpOnly cookie alongside a rotating SHA-256 refresh token.

## CSRF & Tenant Isolation
Cookie-authenticated mutations require an X-CSRF-Token header matching the devdocs_csrf cookie. All endpoints scope MongoDB queries strictly to ownerId.`,
      },
    ];

    const embedCfg = getActiveEmbeddingConfig();
    const embedder = getEmbeddingProvider();

    for (const item of sampleDocs) {
      const chunks = chunkDocumentText(item.content, {
        filename: item.filename,
        fileType: 'md',
        targetTokens: 512,
        overlapTokens: 64,
      });

      let vectors: number[][] = chunks.map(() => new Array(embedCfg.dimension).fill(0.01));
      try {
        const result = await embedder.embedTexts(chunks.map((c) => c.content));
        vectors = result.vectors;
      } catch {
        // Fallback placeholder vectors if offline or API key unconfigured during seed
      }

      const now = new Date().toISOString();
      const doc = await DocumentModel.create({
        ownerId: user._id,
        projectId: project._id,
        filename: item.filename,
        fileType: 'md',
        mimeType: 'text/markdown',
        sizeBytes: Buffer.byteLength(item.content),
        storageKey: `seed/${project._id.toString()}/${item.filename}`,
        status: 'Indexed',
        chunkCount: chunks.length,
        currentStageIndex: 6,
        stages: PIPELINE_STAGES.map((s) => ({ ...s, state: 'completed', timestamp: now })),
        extractedPreview: item.content.slice(0, 260),
        rawContent: item.content,
        contentHash: `seed-${item.filename}`,
      });

      await DocumentChunkModel.insertMany(
        chunks.map((c, idx) => ({
          ownerId: user._id,
          projectId: project._id,
          documentId: doc._id,
          chunkIndex: c.chunkIndex,
          sectionHeading: c.sectionHeading,
          content: c.content,
          tokenCount: c.tokenCount,
          charCount: c.charCount,
          embedding: vectors[idx],
          embeddingModel: embedCfg.model,
          embeddingDimension: embedCfg.dimension,
        }))
      );
    }

    await activityRepository.record({
      ownerId: user._id.toString(),
      projectId: project._id.toString(),
      type: 'project_created',
      title: 'Initialized DevDocs Core Architecture',
      description: 'Seeded starter workspace with architecture and authentication docs.',
      actorName: user.name,
      status: 'success',
    });

    logger.info('Seeded starter project and sample documents');
  }
}

const isEntryScript =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntryScript) {
  connectDatabase()
    .then(() => ensureDemoWorkspaceSeeded())
    .then(() => disconnectDatabase())
    .catch((err) => {
      logger.error('Seed script failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      process.exit(1);
    });
}
