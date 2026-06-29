import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';

function readBearerToken(req) {
  const header = req.get('authorization');
  return header?.startsWith('Bearer ') ? header.slice(7) : null;
}

async function resolveUser(req) {
  const token = readBearerToken(req);
  if (!token) return null;
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    return user?.isActive ? user : null;
  } catch {
    return null;
  }
}

export const optionalAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  next();
};

export const requireAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  if (!req.user) {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required'));
  }
  return next();
};

export const requireRoles =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
