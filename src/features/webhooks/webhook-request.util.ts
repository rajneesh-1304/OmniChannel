import { HttpStatus } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Parses a verified raw JSON request body, sending 400 on malformed JSON.
 */
export function parseWebhookJsonBody<T>(
  req: RawBodyRequest<Request>,
  res: Response,
): T | null {
  if (!Buffer.isBuffer(req.rawBody)) {
    res.sendStatus(HttpStatus.BAD_REQUEST);
    return null;
  }

  try {
    return JSON.parse(req.rawBody.toString('utf8')) as T;
  } catch {
    res.sendStatus(HttpStatus.BAD_REQUEST);
    return null;
  }
}
