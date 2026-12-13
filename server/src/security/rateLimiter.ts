import rateLimit from 'express-rate-limit';

export function createHttpRateLimiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) =>
      req.path.startsWith('/assets/') ||
      req.path.startsWith('/audio/') ||
      req.path.startsWith('/icons/') ||
      req.path === '/manifest.webmanifest',
    message: { error: 'Too many requests, please try again shortly.' },
  });
}

interface Bucket {
  tokens: number;
  lastRefillMs: number;
}

interface ChatWindow {
  lastSentAt: number;
  recentTimestamps: number[];
}

/**
 * Per-socket and per-IP token bucket rate limiter for Socket.IO events and connections,
 * plus per-player sliding-window typed chat limiter (1/s and 10/10s).
 */
export class SocketRateLimiter {
  private readonly socketBuckets = new Map<string, Bucket>();
  private readonly ipConnections = new Map<string, number>();
  private readonly ipEventBuckets = new Map<string, Bucket>();
  private readonly playerChatWindows = new Map<string, ChatWindow>();

  constructor(
    private readonly eventsPerSec: number,
    private readonly maxIpConnections: number
  ) {}

  public tryAcquireConnection(ip: string): boolean {
    const current = this.ipConnections.get(ip) ?? 0;
    if (current >= this.maxIpConnections) {
      return false;
    }
    this.ipConnections.set(ip, current + 1);
    return true;
  }

  public releaseConnection(ip: string, socketId: string): void {
    this.socketBuckets.delete(socketId);
    const current = this.ipConnections.get(ip) ?? 0;
    if (current <= 1) {
      this.ipConnections.delete(ip);
    } else {
      this.ipConnections.set(ip, current - 1);
    }
  }

  public consumeEvent(socketId: string, ip: string): boolean {
    const now = Date.now();
    const socketOk = this.consumeBucket(this.socketBuckets, socketId, this.eventsPerSec, this.eventsPerSec, now);
    if (!socketOk) return false;
    // Scale IP event allowance with active legitimate connections on that IP (prevents shared-WiFi/NAT false positives)
    const activeConns = this.ipConnections.get(ip) ?? 1;
    const ipCapacity = Math.max(this.eventsPerSec * 4, this.eventsPerSec * activeConns);
    return this.consumeBucket(this.ipEventBuckets, ip, ipCapacity, ipCapacity, now);
  }

  private consumeBucket(
    map: Map<string, Bucket>,
    key: string,
    capacity: number,
    refillPerSec: number,
    now: number
  ): boolean {
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { tokens: capacity, lastRefillMs: now };
      map.set(key, bucket);
    } else {
      const elapsedSec = Math.max(0, (now - bucket.lastRefillMs) / 1000);
      bucket.tokens = Math.min(capacity, bucket.tokens + elapsedSec * refillPerSec);
      bucket.lastRefillMs = now;
    }

    if (bucket.tokens < 1) {
      return false;
    }
    bucket.tokens -= 1;
    return true;
  }

  public consumeTypedChat(playerId: string, now = Date.now()): { ok: boolean; reason?: string } {
    let win = this.playerChatWindows.get(playerId);
    if (!win) {
      win = { lastSentAt: 0, recentTimestamps: [] };
      this.playerChatWindows.set(playerId, win);
    }

    if (now - win.lastSentAt < 1000) {
      return { ok: false, reason: 'Please wait 1 second between chat messages.' };
    }

    const cutoff = now - 10_000;
    win.recentTimestamps = win.recentTimestamps.filter((ts) => ts > cutoff);
    if (win.recentTimestamps.length >= 10) {
      return { ok: false, reason: 'Chat limit reached (max 10 messages per 10 seconds).' };
    }

    win.lastSentAt = now;
    win.recentTimestamps.push(now);
    return { ok: true };
  }

  public clearPlayerChatWindow(playerId: string): void {
    this.playerChatWindows.delete(playerId);
  }

  public cleanupStaleIpBuckets(maxIdleMs = 120_000): void {
    const cutoff = Date.now() - maxIdleMs;
    for (const [ip, bucket] of this.ipEventBuckets.entries()) {
      if (bucket.lastRefillMs < cutoff && !this.ipConnections.has(ip)) {
        this.ipEventBuckets.delete(ip);
      }
    }
    const chatCutoff = Date.now() - 60_000;
    for (const [pid, win] of this.playerChatWindows.entries()) {
      if (win.lastSentAt < chatCutoff) {
        this.playerChatWindows.delete(pid);
      }
    }
  }
}
