import { Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';

@Injectable()
export class WebhookSignatureVerifier {
  /**
   * Compares two strings in constant time to prevent timing attacks.
   */
  safeEqual(a = '', b = ''): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && crypto.timingSafeEqual(left, right);
  }

  /**
   * Verifies Meta's x-hub-signature-256 header against comma-separated app secrets.
   */
  verifyMetaSignature(
    rawBody: Buffer,
    signature: string | undefined,
    rawSecrets: string,
  ): boolean {
    if (!signature) {
      return false;
    }

    const secrets = rawSecrets
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return secrets.some((secret) => {
      const expected =
        'sha256=' +
        crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
      return this.safeEqual(signature, expected);
    });
  }

  /**
   * Verifies Telegram's x-telegram-bot-api-secret-token header.
   */
  verifyTelegramSecret(
    headerSecret: string | undefined,
    expectedSecret: string | undefined,
  ): boolean {
    if (!expectedSecret) {
      return false;
    }
    return this.safeEqual(headerSecret ?? '', expectedSecret);
  }

  /**
   * Verifies HTTP Basic Auth password against the configured dashboard password.
   */
  verifyBasicAuthPassword(
    authHeader: string | undefined,
    expectedPassword: string | undefined,
  ): boolean {
    if (!expectedPassword) {
      return false;
    }

    const [, b64 = ''] = (authHeader ?? '').split(' ');
    const decoded = Buffer.from(b64, 'base64').toString('utf8');
    const password = decoded.split(':').slice(1).join(':');
    return this.safeEqual(password, expectedPassword);
  }
}
