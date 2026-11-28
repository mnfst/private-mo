import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

/**
 * The private mode contract, the same in both directions and on both hops
 * (browser to this server, this server to Manifest): the header
 * `x-manifest-metadata-private: true`. Manifest also returns it as `metadata.private` in the body.
 */
export const PRIVATE_HEADER = 'x-manifest-metadata-private';
export const PRIVATE_VALUE = 'true';

export const isPrivateValue = (value: unknown) =>
  typeof value === 'string' && value.trim().toLowerCase() === PRIVATE_VALUE;

export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

/** Wraps the OpenAI SDK pointed at the Manifest gateway. No streaming: one request, one JSON reply. */
@Injectable()
export class ManifestService {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(config: ConfigService) {
    this.client = new OpenAI({
      baseURL: config.getOrThrow<string>('MANIFEST_BASE_URL'),
      apiKey: config.getOrThrow<string>('MANIFEST_API_KEY'),
    });
    this.model = config.get<string>('MANIFEST_MODEL') ?? 'auto';
  }

  /** Sends the conversation to Manifest and returns the reply, with whether Manifest served it on the private route. */
  async complete(messages: ChatTurn[], opts?: { private?: boolean; signal?: AbortSignal }) {
    const { data, response } = await this.client.chat.completions
      .create(
        { model: this.model, messages, stream: false },
        {
          signal: opts?.signal,
          // Once a chat is private, the mark keeps it on the private route: Manifest skips detection.
          headers: opts?.private ? { [PRIVATE_HEADER]: PRIVATE_VALUE } : undefined,
        },
      )
      .withResponse();
    return {
      content: data.choices[0]?.message?.content ?? '',
      model: data.model,
      private: this.isPrivate(response.headers, data),
    };
  }

  /** True when Manifest marked the reply private, in the response header or in the body's `metadata`. */
  private isPrivate(headers: Headers, data: unknown): boolean {
    const metadata = (data as { metadata?: Record<string, unknown> | null }).metadata;
    return isPrivateValue(headers.get(PRIVATE_HEADER)) || isPrivateValue(metadata?.private);
  }
}
