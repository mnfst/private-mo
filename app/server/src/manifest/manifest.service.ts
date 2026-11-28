import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

export type ChatMode = 'mo' | 'private-mo';
export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

/** Wraps the OpenAI SDK pointed at the Manifest gateway. No streaming: one request, one JSON reply. */
@Injectable()
export class ManifestService {
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly modeHeader: string;

  constructor(config: ConfigService) {
    this.client = new OpenAI({
      baseURL: config.getOrThrow<string>('MANIFEST_BASE_URL'),
      apiKey: config.getOrThrow<string>('MANIFEST_API_KEY'),
    });
    this.model = config.get<string>('MANIFEST_MODEL') ?? 'auto';
    this.modeHeader = (config.get<string>('MANIFEST_MODE_HEADER') ?? 'x-manifest-mode').toLowerCase();
  }

  /** Sends the conversation to Manifest and returns the reply with the mode read from the response headers. */
  async complete(messages: ChatTurn[], opts?: { forcePrivate?: boolean; signal?: AbortSignal }) {
    const { data, response } = await this.client.chat.completions
      .create(
        { model: this.model, messages, stream: false },
        {
          signal: opts?.signal,
          // Once a chat is private, tell Manifest to skip detection.
          headers: opts?.forcePrivate ? { 'x-mo-mode': 'private' } : undefined,
        },
      )
      .withResponse();
    return {
      content: data.choices[0]?.message?.content ?? '',
      model: data.model,
      mode: this.readMode(response.headers),
    };
  }

  /** Mode Manifest returned in the response headers. Defaults to normal. */
  private readMode(headers: Headers): ChatMode {
    return headers.get(this.modeHeader) === 'private-mo' ? 'private-mo' : 'mo';
  }
}
