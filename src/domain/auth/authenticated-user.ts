import type { Request } from 'express';

export interface AuthenticatedUser {
  id: number;
  uuid: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
