import rateLimit from 'express-rate-limit';

export function createHttpRateLimiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again shortly.' },
  });
}

interface Bucket {
  tokens: number;
  lastRefillMs: number;
}

/**
 * Per-socket and per-IP token bucket rate limiter for Socket.IO events and connections.
 */
export class SocketRateLimiter {
  private readonly socketBuckets = new Map<string, Bucket>();
  private readonly ipConnections = new Map<string, number>();
  private readonly ipEventBuckets = new Map<string, Bucket>();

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

  public cleanupStaleIpBuckets(maxIdleMs = 120_000): void {
    const cutoff = Date.now() - maxIdleMs;
    for (const [ip, bucket] of this.ipEventBuckets.entries()) {
      if (bucket.lastRefillMs < cutoff && !this.ipConnections.has(ip)) {
        this.ipEventBuckets.delete(ip);
      }
    }
  }
}
