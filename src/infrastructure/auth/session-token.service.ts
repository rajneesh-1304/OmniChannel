import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import { promisify } from 'node:util';
import { AuthenticatedUser } from '../../domain/auth/authenticated-user';

export const SESSION_COOKIE_NAME = 'omnichannel_session';
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SCRYPT_KEY_LEN = 64;
const MAX_PASSWORD_LENGTH = 128;

const scryptAsync = promisify(crypto.scrypt);

interface SessionPayload {
  sub: number;
  uuid: string;
  email: string;
  exp: number;
}

@Injectable()
export class SessionTokenService {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Hashes a plaintext password asynchronously using scrypt and a random 16-byte salt.
   */
  async hashPassword(password: string): Promise<string> {
    if (password.length > MAX_PASSWORD_LENGTH) {
      throw new Error('Password exceeds maximum allowed length');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const derived = (await scryptAsync(
      password,
      salt,
      SCRYPT_KEY_LEN,
    )) as Buffer;
    return `${salt}:${derived.toString('hex')}`;
  }

  /**
   * Verifies a plaintext password asynchronously against a stored scrypt hash in constant time.
   */
  async verifyPassword(
    password: string,
    storedHash: string | null | undefined,
  ): Promise<boolean> {
    if (
      !password ||
      password.length > MAX_PASSWORD_LENGTH ||
      !storedHash ||
      !storedHash.includes(':')
    ) {
      return false;
    }

    const [salt, expectedHex] = storedHash.split(':');
    if (!salt || !expectedHex) {
      return false;
    }

    const expected = Buffer.from(expectedHex, 'hex');
    if (expected.length !== SCRYPT_KEY_LEN) {
      return false;
    }

    const derived = (await scryptAsync(
      password,
      salt,
      SCRYPT_KEY_LEN,
    )) as Buffer;
    return (
      derived.length === expected.length &&
      crypto.timingSafeEqual(derived, expected)
    );
  }

  /**
   * Signs an HMAC-SHA256 session token for an authenticated user.
   */
  signToken(user: AuthenticatedUser, ttlMs = DEFAULT_TTL_MS): string {
    const secret = this.getSecret();
    if (!secret) {
      throw new Error('AUTH_SECRET is not configured');
    }

    const payload: SessionPayload = {
      sub: user.id,
      uuid: user.uuid,
      email: user.email,
      exp: Date.now() + ttlMs,
    };

    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto
      .createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');

    return `${encoded}.${sig}`;
  }

  /**
   * Verifies a signed session token and returns the embedded user identity if valid.
   */
  verifyToken(token: string): AuthenticatedUser | null {
    const secret = this.getSecret();
    if (!secret || !token || !token.includes('.')) {
      return null;
    }

    const parts = token.split('.');
    if (parts.length !== 2) {
      return null;
    }

    const [encoded, providedSig] = parts;
    if (!encoded || !providedSig) {
      return null;
    }

    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');

    const left = Buffer.from(providedSig);
    const right = Buffer.from(expectedSig);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as SessionPayload;

      if (
        !Number.isInteger(payload.sub) ||
        payload.sub <= 0 ||
        typeof payload.uuid !== 'string' ||
        typeof payload.email !== 'string' ||
        typeof payload.exp !== 'number' ||
        payload.exp <= Date.now()
      ) {
        return null;
      }

      return {
        id: payload.sub,
        uuid: payload.uuid,
        email: payload.email,
      };
    } catch {
      return null;
    }
  }

  private getSecret(): string | undefined {
    const secret = this.configService.get<string>('AUTH_SECRET')?.trim();
    return secret && secret.length > 0 ? secret : undefined;
  }
}
