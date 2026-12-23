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
   * Verifies Google Cloud Pub/Sub push token query param or bearer/channel header against GMAIL_PUBSUB_TOKEN.
   */
  verifyGmailPubSubToken(
    providedToken: string | undefined,
    expectedToken: string | undefined,
  ): boolean {
    if (!expectedToken) {
      return false;
    }
    return this.safeEqual(providedToken ?? '', expectedToken);
  }

  /**
   * Computes LinkedIn's HMAC-SHA256 hex challenge response for GET validation.
   */
  computeLinkedInChallengeResponse(
    challengeCode: string,
    clientSecret: string,
  ): string {
    return crypto
      .createHmac('sha256', clientSecret)
      .update(challengeCode)
      .digest('hex');
  }

  /**
   * Verifies LinkedIn's X-LI-Signature header (hmacsha256=<hex>) against LINKEDIN_CLIENT_SECRET.
   */
  verifyLinkedInSignature(
    rawBody: Buffer,
    signature: string | undefined,
    clientSecret: string | undefined,
  ): boolean {
    if (!signature || !clientSecret) {
      return false;
    }

    const digestHex = crypto
      .createHmac('sha256', clientSecret)
      .update(rawBody)
      .digest('hex');

    return (
      this.safeEqual(signature, `hmacsha256=${digestHex}`) ||
      this.safeEqual(signature, digestHex)
    );
  }

  /**
   * Computes X/Twitter's CRC response_token (sha256=<base64>) for GET validation.
   */
  computeTwitterCrcResponse(crcToken: string, consumerSecret: string): string {
    const digest = crypto
      .createHmac('sha256', consumerSecret)
      .update(crcToken)
      .digest('base64');
    return `sha256=${digest}`;
  }

  /**
   * Verifies X/Twitter's x-twitter-webhooks-signature header (sha256=<base64>) against TWITTER_CONSUMER_SECRET.
   */
  verifyTwitterSignature(
    rawBody: Buffer,
    signature: string | undefined,
    consumerSecret: string | undefined,
  ): boolean {
    if (!signature || !consumerSecret) {
      return false;
    }

    const expected =
      'sha256=' +
      crypto
        .createHmac('sha256', consumerSecret)
        .update(rawBody)
        .digest('base64');
    return this.safeEqual(signature, expected);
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
