import jwt, { type SignOptions } from 'jsonwebtoken';
import { env, getJwtSecret } from '../config/env.js';
import type { UserRole } from '../models/User.model.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn']
  };
  return jwt.sign(payload, getJwtSecret(), options);
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded.sub || !decoded.email || !decoded.role) {
    throw new Error('Malformed authentication token');
  }
  return {
    sub: String(decoded.sub),
    email: String(decoded.email),
    role: decoded.role === 'admin' ? 'admin' : 'user'
  };
}
