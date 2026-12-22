import { z } from 'zod';

function parseAppOrigin(value: string, ctx: z.RefinementCtx) {
  try {
    const url = new URL(value);

    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.pathname !== '/' ||
      url.search !== '' ||
      url.hash !== '' ||
      url.username !== '' ||
      url.password !== ''
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'APP_ORIGIN must be an HTTP(S) origin'
      });

      return z.NEVER;
    }

    return url.origin;
  } catch {
    ctx.addIssue({
      code: 'custom',
      message: 'APP_ORIGIN must be an HTTP(S) origin'
    });

    return z.NEVER;
  }
}

const botConfigSchema = z.object({
  CLERK_SECRET_KEY: z.string().min(1),
  CLERK_PUBLISHABLE_KEY: z.string().min(1),
  BOT_SERVICE_TOKEN: z.string().min(1),
  CONVEX_URL: z.string().url().optional(),
  SCHEDULE_CAPABILITY_URL: z.string().url().optional(),
  SCHEDULE_CAPABILITY_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  LISTS_CAPABILITY_URL: z.string().url().optional(),
  LISTS_CAPABILITY_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  INSIGHTS_CAPABILITY_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  FORWARDED_EMAIL_ALLOWED_SENDERS: z.string().default(''),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_WEBHOOK_SECRET: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  INTENT_ROUTER_AI_MODEL: z.string().min(1).optional(),
  INTENT_ROUTER_AI_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_WEBHOOK_SECRET: z.string().min(1),
  TELEGRAM_BOT_USERNAME: z
    .string()
    .regex(/^[A-Za-z0-9_]{5,32}$/)
    .regex(/bot$/i),
  BOT_STORAGE_BACKEND: z.enum(['redis', 'redis-read-only', 'convex']).default('redis'),
  UPSTASH_REDIS_REST_URL: z.string().url().startsWith('https://').optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  APP_ORIGIN: z.string().min(1).transform(parseAppOrigin)
});

export type BotConfig = {
  clerkSecretKey: string;
  clerkPublishableKey: string;
  botServiceToken: string;
  convexUrl?: string;
  scheduleCapabilityUrl?: string;
  scheduleCapabilityTimeoutMs: number;
  listsCapabilityUrl?: string;
  listsCapabilityTimeoutMs: number;
  insightsCapabilityTimeoutMs: number;
  forwardedEmailAllowedSenders: string[];
  resendApiKey?: string;
  resendWebhookSecret?: string;
  openAiApiKey?: string;
  intentRouterAiModel?: string;
  intentRouterAiTimeoutMs: number;
  pairingEnabled: boolean;
  telegramBotToken: string;
  telegramWebhookSecret: string;
  telegramBotUsername: string;
  botStorageBackend?: 'redis-read-only' | 'convex';
  upstashRedisRestUrl?: string;
  upstashRedisRestToken?: string;
  appOrigin: string;
};

export function parseConfig(env: Record<string, unknown>): BotConfig {
  const result = botConfigSchema.safeParse(env);

  if (!result.success) {
    throw new Error('Invalid bot gateway config');
  }

  if (
    result.data.BOT_STORAGE_BACKEND !== 'convex' &&
    (!result.data.UPSTASH_REDIS_REST_URL || !result.data.UPSTASH_REDIS_REST_TOKEN)
  ) {
    throw new Error('Invalid bot gateway config');
  }
  if (result.data.BOT_STORAGE_BACKEND === 'convex' && !result.data.CONVEX_URL) {
    throw new Error('Invalid bot gateway config');
  }

  return {
    clerkSecretKey: result.data.CLERK_SECRET_KEY,
    clerkPublishableKey: result.data.CLERK_PUBLISHABLE_KEY,
    botServiceToken: result.data.BOT_SERVICE_TOKEN,
    convexUrl: result.data.CONVEX_URL,
    scheduleCapabilityUrl: result.data.SCHEDULE_CAPABILITY_URL,
    scheduleCapabilityTimeoutMs: result.data.SCHEDULE_CAPABILITY_TIMEOUT_MS,
    listsCapabilityUrl: result.data.LISTS_CAPABILITY_URL,
    listsCapabilityTimeoutMs: result.data.LISTS_CAPABILITY_TIMEOUT_MS,
    insightsCapabilityTimeoutMs: result.data.INSIGHTS_CAPABILITY_TIMEOUT_MS,
    forwardedEmailAllowedSenders: result.data.FORWARDED_EMAIL_ALLOWED_SENDERS.split(',')
      .map((sender) => sender.trim().toLowerCase())
      .filter(Boolean),
    resendApiKey: result.data.RESEND_API_KEY,
    resendWebhookSecret: result.data.RESEND_WEBHOOK_SECRET,
    openAiApiKey: result.data.OPENAI_API_KEY,
    intentRouterAiModel: result.data.INTENT_ROUTER_AI_MODEL,
    intentRouterAiTimeoutMs: result.data.INTENT_ROUTER_AI_TIMEOUT_MS,
    pairingEnabled: result.data.VERCEL_ENV === 'production',
    telegramBotToken: result.data.TELEGRAM_BOT_TOKEN,
    telegramWebhookSecret: result.data.TELEGRAM_WEBHOOK_SECRET,
    telegramBotUsername: result.data.TELEGRAM_BOT_USERNAME,
    ...(result.data.BOT_STORAGE_BACKEND !== 'redis' && { botStorageBackend: result.data.BOT_STORAGE_BACKEND }),
    upstashRedisRestUrl: result.data.UPSTASH_REDIS_REST_URL,
    upstashRedisRestToken: result.data.UPSTASH_REDIS_REST_TOKEN,
    appOrigin: result.data.APP_ORIGIN
  };
}

export function getConfig() {
  return parseConfig(process.env);
}
