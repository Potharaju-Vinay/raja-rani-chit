export type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'playerName',
  'name',
  'playerToken',
  'token',
  'ip',
  'remoteAddress',
  'authorization',
  'cookie',
]);

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key)) {
      clean[key] = '[REDACTED]';
    } else if (value instanceof Error) {
      clean[key] = { message: value.message, name: value.name };
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

const LEVEL_ORDER: Record<LogLevel, number> = { info: 0, warn: 1, error: 2 };

export function log(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'test' && level === 'info') {
    return;
  }
  const minLevel = (process.env.LOG_LEVEL as LogLevel | undefined) || 'info';
  if (LEVEL_ORDER[level] < (LEVEL_ORDER[minLevel] ?? 0)) {
    return;
  }
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
