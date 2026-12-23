import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedRequest } from '../../domain/auth/authenticated-user';
import {
  SESSION_COOKIE_NAME,
  SessionTokenService,
} from './session-token.service';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly tokenService: SessionTokenService) {}

  /**
   * Authenticates requests using a signed Bearer token or session cookie and attaches req.user.
   */
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(req);

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const user = this.tokenService.verifyToken(token);
    if (!user) {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    req.user = user;
    return true;
  }

  private extractToken(req: Request): string | null {
    const authHeader = req.get('authorization');
    if (authHeader) {
      const [scheme, value] = authHeader.split(' ');
      if (scheme?.toLowerCase() === 'bearer' && value) {
        return value.trim();
      }
    }

    const cookieHeader = req.get('cookie');
    if (!cookieHeader) {
      return null;
    }

    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) {
        continue;
      }
      const name = part.slice(0, idx).trim();
      if (name === SESSION_COOKIE_NAME) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }

    return null;
  }
}
