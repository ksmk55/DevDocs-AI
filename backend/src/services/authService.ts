import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppSettingsModel } from '../models/AppSettings.js';
import { UserModel, type UserDoc } from '../models/User.js';
import type { AuthUserPayload } from '../types/index.js';
import { ConflictError, UnauthorizedError } from '../utils/errors.js';

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function toUserDto(user: UserDoc): AuthUserPayload {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    title: user.title,
    company: user.company,
    avatarInitials: user.avatarInitials,
    createdAt: user.createdAt.toISOString(),
    isDemo: user.isDemo,
  };
}

function signAccessToken(user: UserDoc): string {
  return jwt.sign(
    { sub: user._id.toString(), email: user.email, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'] }
  );
}

function signRefreshToken(user: UserDoc): string {
  return jwt.sign(
    { sub: user._id.toString(), type: 'refresh', jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: `${env.JWT_REFRESH_TTL_DAYS}d` }
  );
}

export const authService = {
  async register(input: { name: string; email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const existing = await UserModel.findOne({ email });
    if (existing) {
      throw new ConflictError('An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await UserModel.create({
      email,
      passwordHash,
      name: input.name.trim(),
      avatarInitials: buildInitials(input.name),
      isDemo: false,
    });

    await AppSettingsModel.create({ ownerId: user._id });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    user.refreshTokens.push({ tokenHash: hashToken(refreshToken), expiresAt });
    await user.save();

    return {
      user: toUserDto(user),
      accessToken,
      refreshToken,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  },

  async login(input: { email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    // Prune expired refresh tokens & keep at most 5 active sessions
    const now = new Date();
    user.refreshTokens = user.refreshTokens
      .filter((t) => t.expiresAt > now)
      .slice(-4);
    user.refreshTokens.push({ tokenHash: hashToken(refreshToken), expiresAt });
    await user.save();

    return {
      user: toUserDto(user),
      accessToken,
      refreshToken,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  },

  async refresh(rawRefreshToken: string) {
    let decoded: { sub: string; type: string };
    try {
      decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as {
        sub: string;
        type: string;
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token.', 'INVALID_REFRESH_TOKEN');
    }

    if (decoded.type !== 'refresh') {
      throw new UnauthorizedError('Invalid token type.', 'INVALID_REFRESH_TOKEN');
    }

    const user = await UserModel.findById(decoded.sub);
    if (!user) {
      throw new UnauthorizedError('User no longer exists.', 'UNAUTHORIZED');
    }

    const incomingHash = hashToken(rawRefreshToken);
    const now = new Date();
    const matchIndex = user.refreshTokens.findIndex(
      (t) => t.tokenHash === incomingHash && t.expiresAt > now
    );

    if (matchIndex === -1) {
      throw new UnauthorizedError('Refresh token revoked or expired.', 'REFRESH_REVOKED');
    }

    // Rotate refresh token
    user.refreshTokens.splice(matchIndex, 1);
    const nextAccessToken = signAccessToken(user);
    const nextRefreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    user.refreshTokens.push({ tokenHash: hashToken(nextRefreshToken), expiresAt });
    await user.save();

    return {
      user: toUserDto(user),
      accessToken: nextAccessToken,
      refreshToken: nextRefreshToken,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  },

  async logout(userId?: string, rawRefreshToken?: string): Promise<void> {
    if (!userId || !rawRefreshToken) return;
    const incomingHash = hashToken(rawRefreshToken);
    await UserModel.findByIdAndUpdate(userId, {
      $pull: { refreshTokens: { tokenHash: incomingHash } },
    });
  },

  async updateProfile(
    userId: string,
    updates: { name?: string; title?: string; company?: string }
  ): Promise<AuthUserPayload> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User account not found.');
    }

    if (updates.name) {
      user.name = updates.name.trim();
      user.avatarInitials = buildInitials(user.name);
    }
    if (updates.title) user.title = updates.title.trim();
    if (updates.company) user.company = updates.company.trim();

    await user.save();
    return toUserDto(user);
  },
};
