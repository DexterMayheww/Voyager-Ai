import { z } from 'zod';

export const chatRoleSchema = z.enum(['user', 'assistant']);

export const chatMessageSchema = z.object({
  role: chatRoleSchema,
  content: z.string().min(1),
});

export const guideWebhookRequestSchema = z.object({
  contractVersion: z.literal('1.0'),
  page: z.literal('guide'),
  userId: z.string().min(1),
  timestamp: z.string().min(1),
  observability: z.object({
    traceId: z.string().min(1),
    sessionId: z.string().min(1),
    clientSentAt: z.string().min(1),
  }),
  messages: z.array(chatMessageSchema).min(1),
});

export const guideWebhookResponseSchema = z.object({
  contractVersion: z.literal('1.0'),
  ok: z.boolean(),
  traceId: z.string().min(1),
  reply: z.string().min(1),
  suggestions: z.array(z.string()).optional(),
  sources: z
    .array(
      z.object({
        title: z.string().min(1),
        url: z.string().url().optional(),
      })
    )
    .optional(),
  metadata: z
    .object({
      model: z.string().optional(),
      latencyMs: z.number().nonnegative().optional(),
    })
    .optional(),
});

export type GuideWebhookRequestSchema = z.infer<typeof guideWebhookRequestSchema>;
export type GuideWebhookResponseSchema = z.infer<typeof guideWebhookResponseSchema>;
