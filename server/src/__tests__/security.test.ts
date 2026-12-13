import { afterEach, describe, expect, it } from 'vitest';
import { io as ioc, Socket } from 'socket.io-client';
import { JoinSuccessPayload, PublicRoomState } from '@rrpc/shared';
import { AppInstance, createAppServer } from '../app';
import { loadConfig } from '../config';

interface AckRes<T = unknown> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

function emitAck<T = unknown>(socket: Socket, event: string, payload: unknown): Promise<AckRes<T>> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res: AckRes<T>) => resolve(res));
  });
}

function waitFor(fn: () => boolean, timeoutMs = 4000): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const id = setInterval(() => {
      if (fn()) {
        clearInterval(id);
        resolve();
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(id);
        reject(new Error('Timeout'));
      }
    }, 20);
  });
}

describe('Security & Anti-Cheat Tests', () => {
  let instance: AppInstance | null = null;
  const sockets: Socket[] = [];

  afterEach(async () => {
    for (const s of sockets) s.disconnect();
    sockets.length = 0;
    if (instance) {
      await instance.close();
      instance = null;
    }
  });

  async function bootServer(eventsPerSec = 50) {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '0',
      CLIENT_ORIGIN: 'http://localhost:5173',
      FAST_TIMERS: 'true',
      SOCKET_EVENTS_PER_SEC: String(eventsPerSec),
      MAX_IP_CONNECTIONS: '50',
    });
    instance = await createAppServer(config);
    await new Promise<void>((resolve) => instance!.httpServer.listen(0, () => resolve()));
    const addr = instance.httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    return `http://127.0.0.1:${port}`;
  }

  async function connect(url: string) {
    const socket = ioc(url, { transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    const states: PublicRoomState[] = [];
    socket.on('room:state', (s: PublicRoomState) => states.push(s));
    await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
    return { socket, states };
  }

  it('rejects invalid payloads, XSS attempts, out-of-range settings, and invalid chat/reactions', async () => {
    const url = await bootServer();
    const { socket } = await connect(url);

    // Too short name
    const shortName = await emitAck(socket, 'room:create', {
      playerName: 'A',
      maxPlayers: 6,
      totalRounds: 5,
    });
    expect(shortName.ok).toBe(false);
    expect(shortName.error?.code).toBe('VALIDATION_ERROR');

    // XSS script tag in name
    const xssName = await emitAck(socket, 'room:create', {
      playerName: '<script>alert(1)</script>',
      maxPlayers: 6,
      totalRounds: 5,
    });
    expect(xssName.ok).toBe(false);
    expect(xssName.error?.code).toBe('VALIDATION_ERROR');

    // Out-of-range players & rounds
    const badLimits = await emitAck(socket, 'room:create', {
      playerName: 'ValidHost',
      maxPlayers: 9,
      totalRounds: 25,
    });
    expect(badLimits.ok).toBe(false);

    // Create valid room, then test free-text chat injection
    const valid = await emitAck<JoinSuccessPayload>(socket, 'room:create', {
      playerName: 'ValidHost',
      maxPlayers: 5,
      totalRounds: 3,
    });
    expect(valid.ok).toBe(true);

    const badChat = await emitAck(socket, 'chat:preset', {
      roomCode: valid.data!.roomCode,
      phraseId: 'CUSTOM_FREE_TEXT_HACK',
    });
    expect(badChat.ok).toBe(false);
    expect(badChat.error?.code).toBe('VALIDATION_ERROR');

    const badReaction = await emitAck(socket, 'chat:reaction', {
      roomCode: valid.data!.roomCode,
      emoji: '<img src=x>',
    });
    expect(badReaction.ok).toBe(false);

    const badAvatar = await emitAck(socket, 'room:create', {
      playerName: 'ValidHost2',
      avatarId: 'malicious-svg',
      avatarColor: 'javascript:alert(1)',
      maxPlayers: 5,
      totalRounds: 1,
    });
    expect(badAvatar.ok).toBe(false);
    expect(badAvatar.error?.code).toBe('VALIDATION_ERROR');
  });

  it('blocks cheating attempts: non-host start, non-police guess, self/Raja guess, double guess', async () => {
    const url = await bootServer();
    const clients = await Promise.all(Array.from({ length: 5 }, () => connect(url)));

    const hostRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'Host',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = hostRes.data!.roomCode;
    const ids = [hostRes.data!.playerId];

    for (let i = 1; i < 5; i++) {
      const jr = await emitAck<JoinSuccessPayload>(clients[i].socket, 'room:join', {
        roomCode,
        playerName: `User${i}`,
      });
      ids.push(jr.data!.playerId);
    }

    // Non-host tries to start
    const nonHostStart = await emitAck(clients[1].socket, 'room:start', { roomCode });
    expect(nonHostStart.ok).toBe(false);
    expect(nonHostStart.error?.code).toBe('NOT_HOST');

    // Start properly
    const hostStart = await emitAck(clients[0].socket, 'room:start', { roomCode });
    expect(hostStart.ok).toBe(true);

    await waitFor(() => clients[0].states.at(-1)?.phase === 'POLICE_GUESS');
    const state = clients[0].states.at(-1)!;
    const policeIdx = ids.indexOf(state.policePlayerId!);
    const rajaIdx = ids.indexOf(state.rajaPlayerId!);
    const nonPoliceIdx = ids.findIndex((_id, idx) => idx !== policeIdx);
    const validSuspectIdx = ids.findIndex((_id, idx) => idx !== policeIdx && idx !== rajaIdx);

    // Non-police tries to guess
    const cheatGuess = await emitAck(clients[nonPoliceIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 1,
      targetPlayerId: ids[validSuspectIdx],
    });
    expect(cheatGuess.ok).toBe(false);
    expect(cheatGuess.error?.code).toBe('NOT_POLICE');

    // Police tries to guess self
    const selfGuess = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 1,
      targetPlayerId: ids[policeIdx],
    });
    expect(selfGuess.ok).toBe(false);
    expect(selfGuess.error?.code).toBe('INVALID_TARGET');

    // Police tries to guess revealed Raja
    const rajaGuess = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 1,
      targetPlayerId: ids[rajaIdx],
    });
    expect(rajaGuess.ok).toBe(false);
    expect(rajaGuess.error?.code).toBe('INVALID_TARGET');

    // Police tries stale round number
    const staleGuess = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 2,
      targetPlayerId: ids[validSuspectIdx],
    });
    expect(staleGuess.ok).toBe(false);
    expect(staleGuess.error?.code).toBe('STALE_ROUND');

    // Police submits valid guess
    const okGuess = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 1,
      targetPlayerId: ids[validSuspectIdx],
    });
    expect(okGuess.ok).toBe(true);

    // Police tries to guess a second time
    const doubleGuess = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
      roomCode,
      roundNumber: 1,
      targetPlayerId: ids[validSuspectIdx],
    });
    expect(doubleGuess.ok).toBe(false);
  });

  it('rate limits event flooding per socket', async () => {
    const url = await bootServer(5); // 5 events/sec cap
    const { socket } = await connect(url);

    const createRes = await emitAck<JoinSuccessPayload>(socket, 'room:create', {
      playerName: 'Spammer',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = createRes.data!.roomCode;

    const results = await Promise.all(
      Array.from({ length: 15 }, () =>
        emitAck(socket, 'chat:reaction', { roomCode, emoji: '👏' })
      )
    );

    const rateLimitedCount = results.filter(
      (r) => !r.ok && r.error?.code === 'RATE_LIMITED'
    ).length;
    expect(rateLimitedCount).toBeGreaterThan(0);
  });

  it('sets Helmet security headers on HTTP responses', async () => {
    const url = await bootServer();
    const res = await fetch(`${url}/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('x-powered-by')).toBeNull();
  });
});
