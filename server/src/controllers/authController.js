import * as authService from '../services/authService.js';
import { success } from '../utils/response.js';

export async function register(req, res) {
  const result = await authService.register(req.body);
  authService.setRefreshCookie(res, result.refreshToken);
  return success(res, { user: result.user, accessToken: result.accessToken }, 201);
}

export async function login(req, res) {
  const result = await authService.login(req.body);
  authService.setRefreshCookie(res, result.refreshToken);
  return success(res, { user: result.user, accessToken: result.accessToken });
}

export async function refresh(req, res) {
  const result = await authService.refresh(req.cookies.refreshToken);
  authService.setRefreshCookie(res, result.refreshToken);
  return success(res, { user: result.user, accessToken: result.accessToken });
}

export async function logout(req, res) {
  await authService.logout(req.cookies.refreshToken);
  authService.clearRefreshCookie(res);
  return success(res, { message: 'Logged out' });
}

export async function me(req, res) {
  return success(res, req.user);
}
