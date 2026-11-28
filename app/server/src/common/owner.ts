import { randomUUID } from 'node:crypto';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { NextFunction, Request, Response } from 'express';

export const OWNER_COOKIE = 'pmo_owner';
type OwnedRequest = Request & { ownerId: string };

/** There is no auth. Each browser gets an anonymous owner id so visitors never see each other's chats. */
export function ownerMiddleware(req: Request, res: Response, next: NextFunction) {
  let id: unknown = req.cookies?.[OWNER_COOKIE];
  if (typeof id !== 'string' || !isUUID(id)) {
    id = randomUUID();
    res.cookie(OWNER_COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure,
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
  }
  (req as OwnedRequest).ownerId = id as string;
  next();
}

export const OwnerId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string =>
  ctx.switchToHttp().getRequest<OwnedRequest>().ownerId,
);
