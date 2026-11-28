import type { IncomingHttpHeaders } from 'http';
import { WORKFLOW_METADATA_HEADER_PREFIX, type WorkflowRunResult } from 'manifest-shared';
import { extractUserTexts } from '../../scoring/text-extractor';
import type { ScorerMessage } from '../../scoring/types';
import type { WorkflowInput } from './workflow-engine';

/** Longest message handed to a classifier; the rest is cut off. */
export const WORKFLOW_MESSAGE_MAX_CHARS = 24_000;

type RawHeaders = IncomingHttpHeaders | Record<string, unknown> | undefined;

/** Lower-cased headers that carry exactly one text value. */
export function workflowHeaders(headers: RawHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (typeof value === 'string') out[name.toLowerCase()] = value;
  }
  return out;
}

function addEntry(target: Record<string, string>, rawKey: string, value: unknown): void {
  const key = rawKey.trim().toLowerCase();
  if (key === '' || typeof value !== 'string' || value.trim() === '') return;
  target[key] = value.trim();
}

/**
 * Metadata the caller sent back: `x-manifest-metadata-<key>` headers, then the
 * text entries of the body's `metadata` object, which win on the same key.
 */
export function workflowMetadata(
  body: Record<string, unknown> | undefined,
  headers: Record<string, string>,
): Record<string, string> {
  const metadata: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (!name.startsWith(WORKFLOW_METADATA_HEADER_PREFIX)) continue;
    addEntry(metadata, name.slice(WORKFLOW_METADATA_HEADER_PREFIX.length), value);
  }
  const raw = body?.metadata;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) addEntry(metadata, key, value);
  }
  return metadata;
}

/** Text of the last user message in a Chat Completions body, capped in length. */
export function lastUserMessage(chatBody: Record<string, unknown> | undefined): string {
  const raw = chatBody?.messages;
  if (!Array.isArray(raw)) return '';
  const messages = raw.filter(
    (message): message is ScorerMessage =>
      Boolean(message) && typeof message === 'object' && typeof message.role === 'string',
  );
  const texts = extractUserTexts(messages);
  const last = texts[texts.length - 1]?.text.trim() ?? '';
  return last.slice(0, WORKFLOW_MESSAGE_MAX_CHARS);
}

/** Everything a workflow reads from one request. */
export function buildWorkflowInput(
  body: Record<string, unknown> | undefined,
  chatBody: Record<string, unknown> | undefined,
  rawHeaders: RawHeaders,
): WorkflowInput {
  const headers = workflowHeaders(rawHeaders);
  return {
    metadata: workflowMetadata(body, headers),
    headers,
    message: lastUserMessage(chatBody),
  };
}

/**
 * The path a run took, for the `X-Manifest-Workflow-Path` response header:
 * `request>already-private:false>privacy-check:yes>private`.
 */
export function workflowPathHeader(result: Pick<WorkflowRunResult, 'steps'>): string {
  return result.steps
    .map((step) =>
      step.type === 'start' || step.output === null ? step.nodeId : `${step.nodeId}:${step.output}`,
    )
    .join('>');
}
