import os from 'node:os';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['info', 'warn', 'error']).default('info'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  CLIENT_ORIGIN: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  FORCE_HTTPS: z.enum(['true', 'false']).optional().default('false'),
  REDIS_URL: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_HTTP_MAX: z.coerce.number().int().min(10).default(120),
  SOCKET_EVENTS_PER_SEC: z.coerce.number().int().min(5).default(20),
  MAX_IP_CONNECTIONS: z.coerce.number().int().min(5).default(100),
  MAX_ROOMS: z.coerce.number().int().min(10).default(2000),
  ROOM_INACTIVITY_TTL_MS: z.coerce.number().int().min(10_000).default(1_800_000),
  RECONNECT_GRACE_MS: z.coerce.number().int().min(1_000).default(45_000),
  FAST_TIMERS: z.enum(['true', 'false']).optional().default('false'),
});

export type ServerConfig = z.infer<typeof EnvSchema> & {
  allowedOrigins: string[];
};

export function getPrivateLanIps(): string[] {
  const ips: string[] = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        ips.push(entry.address);
      }
    }
  }
  return ips;
}

export function loadConfig(overrides: Partial<NodeJS.ProcessEnv> = {}): ServerConfig {
  const parsed = EnvSchema.parse({ ...process.env, ...overrides });
  const lanOrigins = getPrivateLanIps().map((ip) => `http://${ip}:${parsed.PORT}`);
  const rawOrigins =
    parsed.CLIENT_ORIGIN ??
    [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      `http://localhost:${parsed.PORT}`,
      `http://127.0.0.1:${parsed.PORT}`,
      ...lanOrigins,
    ].join(',');
  const allowedOrigins = rawOrigins
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    ...parsed,
    allowedOrigins,
  };
}
