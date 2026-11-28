import { workflowMetadataHeader, type WorkflowDefinition } from 'manifest-shared';

/** Metadata keys the workflow's model steps return, in the order they appear. */
export function returnedMetadataKeys(definition: WorkflowDefinition): string[] {
  const keys = new Set<string>();
  for (const node of definition.nodes) {
    if (node.type !== 'inference') continue;
    for (const key of Object.keys(node.metadata)) keys.add(key);
  }
  return [...keys];
}

/** Name of the header that carries a metadata key, for a client that streams. */
export function metadataHeaderName(definition: WorkflowDefinition): string {
  return workflowMetadataHeader(returnedMetadataKeys(definition)[0] ?? 'private');
}

/**
 * TypeScript for a backend using the OpenAI SDK: send the conversation's
 * metadata with every request and keep whatever the response returns.
 */
export function clientSnippet(baseUrl: string, definition: WorkflowDefinition): string {
  const key = returnedMetadataKeys(definition)[0] ?? 'private';
  return `import OpenAI from 'openai';

const gateway = new OpenAI({
  baseURL: '${baseUrl}',
  apiKey: process.env.MANIFEST_API_KEY, // this harness's key (mnfst_...)
});

// One metadata object per conversation, kept wherever you keep the conversation.
const metadataByConversation = new Map<string, Record<string, string>>();

export async function reply(
  conversationId: string,
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
) {
  const completion = await gateway.chat.completions.create({
    model: 'auto', // ignored: the workflow picks the model
    messages,
    metadata: metadataByConversation.get(conversationId) ?? {},
  });

  // A model step that marks its responses returns e.g. { ${key}: "true" }.
  const returned = (completion as { metadata?: Record<string, string> }).metadata;
  if (returned) {
    metadataByConversation.set(conversationId, {
      ...metadataByConversation.get(conversationId),
      ...returned,
    });
  }
  return completion.choices[0].message;
}`;
}
