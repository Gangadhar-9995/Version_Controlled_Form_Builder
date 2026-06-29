import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const refreshCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

async function issueTokens(user) {
  const accessToken = createAccessToken(user);
  const refreshToken = createRefreshToken(user);
  const decoded = jwt.decode(refreshToken);
  await RefreshToken.create({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(decoded.exp * 1000),
  });
  return { accessToken, refreshToken };
}

export async function register(input) {
  const exists = await User.exists({ email: input.email });
  if (exists) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered');
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await bcrypt.hash(input.password, 12),
    role: 'creator',
  });
  return { user, ...(await issueTokens(user)) };
}

export async function login(input) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  if (!user.isActive) throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
  return { user, ...(await issueTokens(user)) };
}

export async function refresh(refreshToken) {
  if (!refreshToken) throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is missing');
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }
  const stored = await RefreshToken.findOne({
    tokenHash: hashToken(refreshToken),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  const user = stored && (await User.findById(payload.sub));
  if (!user?.isActive) throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is no longer valid');
  stored.revokedAt = new Date();
  await stored.save();
  return { user, ...(await issueTokens(user)) };
}

export async function logout(refreshToken) {
  if (refreshToken) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(refreshToken), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
}

export function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, refreshCookieOptions);
}

export function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', refreshCookieOptions);
}
