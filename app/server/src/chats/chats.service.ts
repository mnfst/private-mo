import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { ChatTurn, ManifestService } from '../manifest/manifest.service';
import { SYSTEM_PROMPT, withPrivateWelcome } from './assistant-prompt';
import { CompletionDto } from './dto/completion.dto';
import { ChatMessage } from './entities/chat-message.entity';
import { Chat } from './entities/chat.entity';

export const PAGE_SIZE = 60;

const toMessageView = (m: ChatMessage) => ({
  id: m.id,
  parentId: m.parentId,
  role: m.role,
  content: m.content,
  model: m.model,
  done: m.done,
  error: m.error,
  timestamp: m.createdAt,
});

@Injectable()
export class ChatsService {
  private readonly logger = new Logger(ChatsService.name);

  constructor(
    @InjectRepository(Chat) private readonly chats: Repository<Chat>,
    @InjectRepository(ChatMessage) private readonly messages: Repository<ChatMessage>,
    @InjectDataSource() private readonly ds: DataSource,
    private readonly manifest: ManifestService,
  ) {}

  async list(ownerId: string, page = 1) {
    const [items, total] = await this.chats.findAndCount({
      where: { ownerId },
      select: { id: true, title: true, createdAt: true, updatedAt: true },
      order: { updatedAt: 'DESC' },
      skip: (Math.max(page, 1) - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  /** Returns the chat with its history in the Open WebUI shape: a message map plus the current leaf. */
  async get(ownerId: string, id: string) {
    const chat = await this.owned(ownerId, id);
    const rows = await this.messages.find({ where: { chatId: chat.id }, order: { createdAt: 'ASC' } });
    const messages: Record<string, ReturnType<typeof toMessageView> & { childrenIds: string[] }> = {};
    for (const m of rows) messages[m.id] = { ...toMessageView(m), childrenIds: [] };
    for (const m of rows) if (m.parentId && messages[m.parentId]) messages[m.parentId].childrenIds.push(m.id);
    return {
      id: chat.id,
      title: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      history: { messages, currentId: chat.currentMessageId },
    };
  }

  async rename(ownerId: string, id: string, title: string) {
    const chat = await this.owned(ownerId, id);
    await this.chats.update(chat.id, { title });
    return { id: chat.id, title };
  }

  async remove(ownerId: string, id: string) {
    const chat = await this.owned(ownerId, id);
    await this.chats.delete(chat.id);
    return { deleted: true };
  }

  /**
   * One turn. The server reads the private mark from the Manifest response before it stores anything.
   * Private turns are never written to the database and never read from it.
   */
  async complete(ownerId: string, dto: CompletionDto, isPrivate: boolean, signal: AbortSignal) {
    const user = dto.userMessage;

    if (isPrivate) {
      const prior: ChatTurn[] = dto.messages ?? [];
      const result = await this.ask(prior, user.content, {
        private: true,
        signal,
      });
      return this.reply(dto.chatId ?? null, 'private', dto, user.id, result);
    }

    if (dto.chatId !== undefined && dto.chatId !== null && !isUUID(dto.chatId)) {
      throw new BadRequestException('chatId must be a UUID in normal mode.');
    }

    let chat: Chat | null = null;
    let parentId = dto.parentId ?? null;
    let userExists = false;
    let prior: ChatTurn[] = [];

    if (dto.chatId) {
      chat = await this.owned(ownerId, dto.chatId);
      const rows = await this.messages.find({ where: { chatId: chat.id } });
      const byId = new Map(rows.map((m) => [m.id, m]));
      const existing = byId.get(user.id);
      if (existing) {
        // Regenerate: the user message is already stored.
        userExists = true;
        parentId = existing.parentId;
      }
      prior = this.walk(byId, parentId);
    }

    const result = await this.ask(prior, user.content, { signal });

    if (result.private) {
      // Manifest flagged this turn. Store nothing. The browser switches to private mode,
      // and the reply opens by telling the user so.
      const welcomed = { ...result, content: withPrivateWelcome(result.content) };
      return this.reply(dto.chatId ?? null, 'private', dto, user.id, welcomed);
    }

    const isNewChat = !chat;
    try {
      chat = await this.ds.transaction(async (tx) => {
        let current = chat;
        if (!current) {
          current = await tx.save(
            tx.create(Chat, { ownerId, title: this.truncate(user.content), currentMessageId: null }),
          );
        }
        if (!userExists) {
          await tx.insert(ChatMessage, {
            id: user.id,
            chatId: current.id,
            parentId,
            role: 'user',
            content: user.content,
            model: null,
            done: true,
            error: null,
          });
        }
        await tx.insert(ChatMessage, {
          id: dto.id,
          chatId: current.id,
          parentId: user.id,
          role: 'assistant',
          content: result.content,
          model: result.model,
          done: true,
          error: null,
        });
        await tx.update(Chat, current.id, { currentMessageId: dto.id });
        return current;
      });
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new ConflictException('Message id already exists.');
      throw e;
    }

    if (isNewChat) void this.generateTitle(chat.id, user.content, result.content);
    return this.reply(chat.id, 'normal', dto, user.id, result);
  }

  /** Sends the conversation to the model, with Mo's instructions first. */
  private ask(prior: ChatTurn[], text: string, opts: { private?: boolean; signal: AbortSignal }) {
    const system: ChatTurn = { role: 'system', content: SYSTEM_PROMPT };
    return this.manifest.complete([system, ...prior, { role: 'user', content: text }], opts);
  }

  private reply(
    chatId: string | null,
    mode: 'normal' | 'private',
    dto: CompletionDto,
    userMessageId: string,
    result: { content: string; model: string },
  ) {
    return {
      chatId,
      mode,
      message: {
        id: dto.id,
        parentId: userMessageId,
        role: 'assistant' as const,
        content: result.content,
        model: result.model,
        done: true,
      },
    };
  }

  /** Chain of turns from the root down to `fromId`, as sent to the model. */
  private walk(byId: Map<string, ChatMessage>, fromId: string | null): ChatTurn[] {
    const turns: ChatTurn[] = [];
    let id = fromId;
    for (let i = 0; id && i < 1000; i++) {
      const m = byId.get(id);
      if (!m) break;
      turns.unshift({ role: m.role, content: m.content });
      id = m.parentId;
    }
    return turns;
  }

  private truncate(text: string) {
    const oneLine = text.replace(/\s+/g, ' ').trim();
    return oneLine.length > 40 ? `${oneLine.slice(0, 40)}…` : oneLine;
  }

  /** Background title, as in Open WebUI. Skipped when Manifest flags the title request as private. */
  private async generateTitle(chatId: string, userText: string, assistantText: string) {
    try {
      const r = await this.manifest.complete([
        { role: 'system', content: 'Write a title of 2 to 4 words for this conversation. Reply with the title only, without quotes.' },
        { role: 'user', content: `User: ${userText}\nAssistant: ${assistantText}` },
      ]);
      const title = r.content.trim().replace(/^["']+|["']+$/g, '').slice(0, 80);
      if (title && !r.private) await this.chats.update(chatId, { title });
    } catch (e) {
      this.logger.warn(`Title generation failed: ${(e as Error).name}`);
    }
  }

  private async owned(ownerId: string, id: string) {
    if (!isUUID(id)) throw new NotFoundException();
    const chat = await this.chats.findOne({ where: { id, ownerId } });
    if (!chat) throw new NotFoundException();
    return chat;
  }
}
