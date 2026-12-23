import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../../../domain/auth/authenticated-user';
import { SessionAuthGuard } from '../../../infrastructure/auth/session-auth.guard';
import { NotificationStreamService } from './notification-stream.service';

@Controller('api')
@UseGuards(SessionAuthGuard)
export class StreamNotificationsController {
  constructor(private readonly streamService: NotificationStreamService) {}

  /**
   * Streams recent and live webhook notifications for the authenticated user over SSE.
   */
  @Get('stream')
  async stream(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<void> {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();

    const recentEvents = await this.streamService.getRecentEvents(
      req.user.id,
      100,
    );
    for (const event of recentEvents) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }

    const unsubscribe = this.streamService.subscribe(req.user.id, res);
    req.on('close', unsubscribe);
  }
}
