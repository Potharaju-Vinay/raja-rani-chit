import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { Server as SocketIOServer } from 'socket.io';
import { GAME_LIMITS } from '@rrpc/shared';
import { ServerConfig } from './config';
import { RoomManager } from './game/roomManager';
import { log } from './logger';
import { createHttpRateLimiter, SocketRateLimiter } from './security/rateLimiter';
import { registerSocketHandlers } from './socket/handlers';

export interface AppInstance {
  app: Express;
  httpServer: http.Server;
  io: SocketIOServer;
  roomManager: RoomManager;
  rateLimiter: SocketRateLimiter;
  close: () => Promise<void>;
}

export async function createAppServer(config: ServerConfig): Promise<AppInstance> {
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY);
  app.disable('x-powered-by');

  if (config.NODE_ENV === 'production' && config.FORCE_HTTPS === 'true') {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (!req.secure && req.headers['x-forwarded-proto'] !== 'https') {
        const host = req.headers.host;
        if (host) {
          res.redirect(301, `https://${host}${req.originalUrl}`);
          return;
        }
      }
      next();
    });
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          fontSrc: ["'self'", 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'"],
          connectSrc: ["'self'", 'ws:', 'wss:', ...config.allowedOrigins],
          manifestSrc: ["'self'"],
          workerSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use(createHttpRateLimiter(config.RATE_LIMIT_WINDOW_MS, config.RATE_LIMIT_HTTP_MAX));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    maxHttpBufferSize: GAME_LIMITS.MAX_SOCKET_PAYLOAD_BYTES,
    pingInterval: 20_000,
    pingTimeout: 15_000,
    cors: {
      origin: config.allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  let pubClient: Redis | null = null;
  let subClient: Redis | null = null;

  if (config.REDIS_URL) {
    try {
      pubClient = new Redis(config.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 3 });
      subClient = pubClient.duplicate();
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      log('info', 'redis_adapter_connected');
    } catch (err) {
      log('error', 'redis_adapter_connection_failed', { err });
      if (pubClient) pubClient.disconnect();
      if (subClient) subClient.disconnect();
      pubClient = null;
      subClient = null;
      throw err;
    }
  }

  const rateLimiter = new SocketRateLimiter(
    config.SOCKET_EVENTS_PER_SEC,
    config.MAX_IP_CONNECTIONS
  );
  const roomManager = new RoomManager(io, config, rateLimiter);
  roomManager.startCleanupSweep();
  const limiterCleanup = setInterval(() => {
    rateLimiter.cleanupStaleIpBuckets();
  }, 120_000);
  limiterCleanup.unref();

  registerSocketHandlers(io, roomManager, rateLimiter, config.TRUST_PROXY);

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      rooms: roomManager.getRoomCount(),
      redisAdapter: Boolean(pubClient),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/network-info', (_req: Request, res: Response) => {
    const nets = os.networkInterfaces();
    let lanIp: string | null = null;
    for (const entries of Object.values(nets)) {
      if (!entries) continue;
      for (const entry of entries) {
        if (entry.family === 'IPv4' && !entry.internal) {
          lanIp = entry.address;
          break;
        }
      }
      if (lanIp) break;
    }
    res.status(200).json({
      lanIp,
      port: config.PORT,
    });
  });

  // Serve built frontend if present (production / Docker)
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use('/assets', express.static(path.join(clientDistDir, 'assets'), { maxAge: '365d', immutable: true }));
    app.use('/audio', express.static(path.join(clientDistDir, 'audio'), { maxAge: '365d', immutable: true }));
    app.use('/icons', express.static(path.join(clientDistDir, 'icons'), { maxAge: '365d', immutable: true }));
    app.use(
      express.static(clientDistDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/socket.io') || req.path === '/health' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message === 'Not allowed by CORS') {
      res.status(403).json({ error: 'Origin not allowed' });
      return;
    }
    log('error', 'http_error', { err });
    res.status(500).json({ error: 'Internal server error' });
  });

  const close = async () => {
    clearInterval(limiterCleanup);
    roomManager.stop();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
    if (pubClient) await pubClient.quit().catch(() => {});
    if (subClient) await subClient.quit().catch(() => {});
  };

  return { app, httpServer, io, roomManager, rateLimiter, close };
}
