import { BadGatewayException, Body, Controller, Headers, HttpException, Logger, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { OwnerId } from '../common/owner';
import { isPrivateValue, PRIVATE_HEADER, PRIVATE_VALUE } from '../manifest/manifest.service';
import { ChatsService } from './chats.service';
import { CompletionDto } from './dto/completion.dto';

@Controller('chat')
export class CompletionsController {
  private readonly logger = new Logger(CompletionsController.name);

  constructor(private readonly chats: ChatsService) {}

  /**
   * No streaming: one request, one JSON reply carrying the answer and the mode.
   * The browser sends the private header while its session is private. The reply
   * carries the same header when the turn was private, so the browser switches.
   */
  @Post('completions')
  async complete(
    @OwnerId() ownerId: string,
    @Body() dto: CompletionDto,
    @Headers(PRIVATE_HEADER) privateHeader: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    // "Stop" in the browser aborts the request. Cancel the upstream call too.
    const abort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abort.abort();
    });
    try {
      const reply = await this.chats.complete(ownerId, dto, isPrivateValue(privateHeader), abort.signal);
      if (reply.mode === 'private') res.setHeader(PRIVATE_HEADER, PRIVATE_VALUE);
      return reply;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      // Log the error type only. Never log message content.
      this.logger.warn(`Completion failed: ${(e as Error).name} ${(e as { status?: number }).status ?? ''}`);
      throw new BadGatewayException('The model request failed.');
    }
  }
}
