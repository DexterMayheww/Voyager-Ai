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

export const homeWebhookResponseSchema = z.object({
  contractVersion: z.literal('1.0'),
  ok: z.boolean(),
  recommendations: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      category: z.string().min(1),
      lat: z.number(),
      lng: z.number(),
      distanceKm: z.number(),
    })
  ),
});

export const placesWebhookRequestSchema = z.object({
  contractVersion: z.literal('1.0'),
  page: z.literal('places'),
  userId: z.string().min(1),
  timestamp: z.string().min(1),
  observability: z.object({
    traceId: z.string().min(1),
    sessionId: z.string().min(1),
    clientSentAt: z.string().min(1),
  }),
  filters: z.object({
    categories: z
      .array(
        z.enum([
          'tourist_attraction',
          'markets',
          'hotels',
          'homestays',
          'cafes',
          'restaurants',
          'hospitals',
        ])
      )
      .optional(),
    maxDistanceKm: z.number().positive().optional(),
    context: z
      .object({
        city: z.string().min(1),
      })
      .optional(),
  }),
});

export const placesWebhookResponseSchema = z.object({
  contractVersion: z.literal('1.0'),
  ok: z.boolean(),
  traceId: z.string().min(1),
  sections: z
    .object({
      tourist_attraction: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      markets: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      hotels: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      homestays: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      cafes: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      restaurants: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
      hospitals: z
        .array(z.object({ name: z.string().min(1), area: z.string().min(1), rating: z.number() }))
        .optional(),
    })
    .partial(),
});

export const transportWebhookResponseSchema = z.object({
  contractVersion: z.literal('1.0'),
  ok: z.boolean(),
  traceId: z.string().min(1),
  taxis: z.array(
    z.object({
      name: z.string().min(1),
      etaMin: z.number(),
      fareBaseInr: z.number(),
    })
  ),
  autoParking: z.array(
    z.object({
      name: z.string().min(1),
      availability: z.enum(['low', 'medium', 'high']),
      fareTypicalInr: z.string().min(1),
    })
  ),
  traffic: z.array(
    z.object({
      route: z.string().min(1),
      status: z.enum(['light', 'moderate', 'heavy']),
      surgeInr: z.number(),
    })
  ),
});

export type GuideWebhookRequestSchema = z.infer<typeof guideWebhookRequestSchema>;
export type GuideWebhookResponseSchema = z.infer<typeof guideWebhookResponseSchema>;
export type HomeWebhookResponseSchema = z.infer<typeof homeWebhookResponseSchema>;
export type PlacesWebhookRequestSchema = z.infer<typeof placesWebhookRequestSchema>;
export type PlacesWebhookResponseSchema = z.infer<typeof placesWebhookResponseSchema>;
export type TransportWebhookResponseSchema = z.infer<typeof transportWebhookResponseSchema>;
