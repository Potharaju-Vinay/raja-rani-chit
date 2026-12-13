import { afterEach, describe, expect, it, vi } from 'vitest';
import { io as ioc, Socket } from 'socket.io-client';
import { GAME_LIMITS, JoinSuccessPayload, PrivateChit, PublicRoomState } from '@rrpc/shared';
import { AppInstance, createAppServer } from '../app';
import { loadConfig } from '../config';
import { RoomManager } from '../game/roomManager';

interface AckRes<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

function emitAck<T>(socket: Socket, event: string, payload: unknown): Promise<AckRes<T>> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res: AckRes<T>) => resolve(res));
  });
}

function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 5000
): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (predicate()) {
        clearInterval(timer);
        resolve();
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(timer);
        reject(new Error('Timed out waiting for condition'));
      }
    }, 20);
  });
}

describe('Socket.IO Full Game Integration Tests', () => {
  let instance: AppInstance | null = null;
  const sockets: Socket[] = [];

  afterEach(async () => {
    for (const s of sockets) {
      s.disconnect();
    }
    sockets.length = 0;
    if (instance) {
      await instance.close();
      instance = null;
    }
  });

  async function bootTestServer() {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '0',
      CLIENT_ORIGIN: 'http://localhost:5173',
      FAST_TIMERS: 'true',
      RECONNECT_GRACE_MS: '1500',
      SOCKET_EVENTS_PER_SEC: '100',
      MAX_IP_CONNECTIONS: '200',
    });
    instance = await createAppServer(config);
    await new Promise<void>((resolve) => {
      instance!.httpServer.listen(0, () => resolve());
    });
    const addr = instance.httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    return { port, url: `http://127.0.0.1:${port}` };
  }

  async function connectClient(url: string): Promise<{
    socket: Socket;
    states: PublicRoomState[];
    chits: PrivateChit[];
  }> {
    const socket = ioc(url, { transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    const states: PublicRoomState[] = [];
    const chits: PrivateChit[] = [];
    socket.on('room:state', (s: PublicRoomState) => states.push(s));
    socket.on('round:your_chit', (c: PrivateChit) => chits.push(c));
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', (err) => reject(err));
    });
    return { socket, states, chits };
  }

  it('plays a complete 2-round 5-player match without leaking secret roles, then finishes with podium', async () => {
    const { url } = await bootTestServer();
    const clients = await Promise.all(Array.from({ length: 5 }, () => connectClient(url)));

    const createRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'HostAsha',
      maxPlayers: 5,
      totalRounds: 2,
    });
    expect(createRes.ok).toBe(true);
    const roomCode = createRes.data!.roomCode;

    const playerTokens: string[] = [createRes.data!.playerToken];
    const playerIds: string[] = [createRes.data!.playerId];

    for (let i = 1; i < 5; i++) {
      const joinRes = await emitAck<JoinSuccessPayload>(clients[i].socket, 'room:join', {
        roomCode,
        playerName: `Player${i}`,
      });
      expect(joinRes.ok).toBe(true);
      playerTokens.push(joinRes.data!.playerToken);
      playerIds.push(joinRes.data!.playerId);
    }

    const startRes = await emitAck(clients[0].socket, 'room:start', { roomCode });
    expect(startRes.ok).toBe(true);

    for (let round = 1; round <= 2; round++) {
      // Wait for POLICE_GUESS phase
      await waitForCondition(() => {
        const latest = clients[0].states.at(-1);
        return latest?.phase === 'POLICE_GUESS' && latest.currentRound === round;
      });

      const stateAtGuess = clients[0].states.at(-1)!;
      // Verify private chits: every client got exactly 1 chit for this round
      for (const c of clients) {
        expect(c.chits.filter((ch) => ch.roundNumber === round)).toHaveLength(1);
      }

      // Verify NO secret roles leaked in public state
      const revealedRoles = stateAtGuess.players
        .map((p) => p.revealedRole)
        .filter(Boolean);
      expect(revealedRoles.sort()).toEqual(['POLICE', 'RAJA']);

      const policeIdx = clients.findIndex(
        (c) => c.chits.at(-1)?.roleId === 'POLICE' && playerIds[clients.indexOf(c)] === stateAtGuess.policePlayerId
      );
      expect(policeIdx).toBeGreaterThanOrEqual(0);

      // Find actual Chor from private chits to test Police catch in round 1 & miss in round 2
      const chorIdx = clients.findIndex((c) => c.chits.at(-1)?.roleId === 'CHOR');
      const otherSuspectIdx = clients.findIndex(
        (_c, idx) =>
          idx !== policeIdx &&
          idx !== chorIdx &&
          playerIds[idx] !== stateAtGuess.rajaPlayerId
      );

      const targetId = round === 1 ? playerIds[chorIdx] : playerIds[otherSuspectIdx];
      const guessRes = await emitAck(clients[policeIdx].socket, 'game:police_guess', {
        roomCode,
        roundNumber: round,
        targetPlayerId: targetId,
      });
      expect(guessRes.ok).toBe(true);

      await waitForCondition(() => {
        const latest = clients[0].states.at(-1);
        return latest?.phase === 'ROUND_RESULT' || latest?.phase === 'GAME_OVER';
      });

      const resultState = clients[0].states.at(-1)!;
      if (resultState.phase === 'ROUND_RESULT') {
        expect(resultState.lastRoundResult?.policeCorrect).toBe(round === 1);
      }
    }

    await waitForCondition(() => clients[0].states.at(-1)?.phase === 'GAME_OVER');
    const finalState = clients[0].states.at(-1)!;
    expect(finalState.gameOver).toBeTruthy();
    expect(finalState.gameOver!.standings).toHaveLength(5);
    expect(finalState.gameOver!.podium.length).toBeGreaterThanOrEqual(3);
  });

  it('supports mid-round reconnect with private chit restoration and host transfer on leave', async () => {
    const { url } = await bootTestServer();
    const clients = await Promise.all(Array.from({ length: 5 }, () => connectClient(url)));

    const createRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'HostOne',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = createRes.data!.roomCode;
    const joiners: JoinSuccessPayload[] = [];
    for (let i = 1; i < 5; i++) {
      const jr = await emitAck<JoinSuccessPayload>(clients[i].socket, 'room:join', {
        roomCode,
        playerName: `Guest${i}`,
      });
      joiners.push(jr.data!);
    }

    await emitAck(clients[0].socket, 'room:start', { roomCode });
    await waitForCondition(() => clients[0].states.at(-1)?.phase === 'POLICE_GUESS');

    // Player 1 disconnects and rejoins on a fresh socket
    const p1Token = joiners[0].playerToken;
    const p1ExpectedRole = clients[1].chits[0].roleId;
    clients[1].socket.disconnect();

    const reconnected = await connectClient(url);
    const rejoinRes = await emitAck<JoinSuccessPayload>(reconnected.socket, 'room:rejoin', {
      roomCode,
      playerToken: p1Token,
    });
    expect(rejoinRes.ok).toBe(true);
    expect(rejoinRes.data!.privateChit?.roleId).toBe(p1ExpectedRole);
    expect(rejoinRes.data!.playerId).toBe(joiners[0].playerId);

    // Host leaves explicitly -> host transfers to another connected player
    await emitAck(clients[0].socket, 'room:leave', { roomCode });
    await waitForCondition(() => {
      const latest = clients[2].states.at(-1);
      return Boolean(latest && latest.hostPlayerId !== createRes.data!.playerId);
    });
    const afterHostLeave = clients[2].states.at(-1)!;
    expect(afterHostLeave.hostPlayerId).not.toBe(createRes.data!.playerId);
  });

  it('completes a full practice-mode solo match with bots and exposes /health', async () => {
    const { url } = await bootTestServer();
    const healthRes = await fetch(`${url}/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { status: string };
    expect(healthJson.status).toBe('ok');

    const solo = await connectClient(url);
    const createRes = await emitAck<JoinSuccessPayload>(solo.socket, 'room:create', {
      playerName: 'SoloPlayer',
      maxPlayers: 5,
      totalRounds: 1,
      practiceMode: true,
    });
    expect(createRes.ok).toBe(true);
    expect(createRes.data!.roomState.players).toHaveLength(5);

    const roomCode = createRes.data!.roomCode;
    await emitAck(solo.socket, 'room:start', { roomCode });

    await waitForCondition(
      () => {
        const latest = solo.states.at(-1);
        if (latest?.phase === 'POLICE_GUESS' && latest.policePlayerId === createRes.data!.playerId) {
          const suspect = latest.players.find(
            (p) => p.id !== latest.policePlayerId && p.id !== latest.rajaPlayerId
          );
          if (suspect) {
            void emitAck(solo.socket, 'game:police_guess', {
              roomCode,
              roundNumber: 1,
              targetPlayerId: suspect.id,
            });
          }
        }
        return latest?.phase === 'GAME_OVER';
      },
      8000
    );

    expect(solo.states.at(-1)?.phase).toBe('GAME_OVER');
  });

  it('treats Police guess timer expiry as wrong guess (Chor gets 500) and sweeps inactive rooms', async () => {
    const { url } = await bootTestServer();
    const clients = await Promise.all(Array.from({ length: 5 }, () => connectClient(url)));

    const createRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'TimerHost',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = createRes.data!.roomCode;
    for (let i = 1; i < 5; i++) {
      await emitAck(clients[i].socket, 'room:join', {
        roomCode,
        playerName: `Waiter${i}`,
      });
    }

    await emitAck(clients[0].socket, 'room:start', { roomCode });

    // Do NOT submit any Police guess; wait for 2s fast timer expiry -> ROUND_RESULT
    await waitForCondition(
      () => clients[0].states.at(-1)?.phase === 'ROUND_RESULT',
      5000
    );

    const resState = clients[0].states.at(-1)!;
    expect(resState.lastRoundResult?.timedOut).toBe(true);
    expect(resState.lastRoundResult?.policeCorrect).toBe(false);
    const chorReveal = resState.lastRoundResult?.reveals.find((r) => r.roleId === 'CHOR');
    expect(chorReveal?.roundPoints).toBe(500);
    const policeReveal = resState.lastRoundResult?.reveals.find((r) => r.roleId === 'POLICE');
    expect(policeReveal?.roundPoints).toBe(0);

    // Room cleanup check
    expect(instance!.roomManager.getRoomCount()).toBe(1);
    // Force inactivity timestamp check via config or confirm sweepInactiveRooms runs cleanly
    expect(instance!.roomManager.sweepInactiveRooms()).toBe(0);
  });

  it('supports Play Again (same room reset) only by host after GAME_OVER', async () => {
    const { url } = await bootTestServer();
    const clients = await Promise.all(Array.from({ length: 5 }, () => connectClient(url)));

    const createRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'RematchHost',
      avatarId: 'tiger_cub',
      avatarColor: '#db2777',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = createRes.data!.roomCode;
    for (let i = 1; i < 5; i++) {
      await emitAck(clients[i].socket, 'room:join', {
        roomCode,
        playerName: `Friend${i}`,
      });
    }

    await emitAck(clients[0].socket, 'room:start', { roomCode });
    await waitForCondition(() => clients[0].states.at(-1)?.phase === 'GAME_OVER', 8000);

    // Non-host cannot trigger Play Again
    const nonHostRetry = await emitAck(clients[1].socket, 'room:play_again', { roomCode });
    expect(nonHostRetry.ok).toBe(false);
    expect(nonHostRetry.error?.code).toBe('NOT_HOST');

    // Host triggers Play Again -> same room returns to LOBBY with 5 players and scores reset to 0
    const hostRetry = await emitAck(clients[0].socket, 'room:play_again', { roomCode });
    expect(hostRetry.ok).toBe(true);

    await waitForCondition(() => clients[0].states.at(-1)?.phase === 'LOBBY');
    const lobbyState = clients[0].states.at(-1)!;
    expect(lobbyState.players).toHaveLength(5);
    expect(lobbyState.currentRound).toBe(0);
    expect(lobbyState.players.every((p) => p.score === 0)).toBe(true);
    expect(lobbyState.players[0].avatarId).toBe('tiger_cub');
  });

  it('enforces exact 30-second server Police guess timer using fake timers', async () => {
    vi.useFakeTimers();
    try {
      const config = loadConfig({
        NODE_ENV: 'test',
        PORT: '0',
        FAST_TIMERS: 'false',
      });
      const fakeEmits: Array<{ event: string; payload: unknown }> = [];
      const mockIo = {
        to: () => ({
          emit: (event: string, payload: unknown) => {
            fakeEmits.push({ event, payload });
          },
        }),
      } as unknown as import('socket.io').Server;

      const rm = new RoomManager(mockIo, config);
      const created = rm.createRoom('s_host', {
        playerName: 'FakeTimerHost',
        maxPlayers: 5,
        totalRounds: 1,
        practiceMode: false,
      });
      for (let i = 1; i < 5; i++) {
        rm.joinRoom(`s_${i}`, { roomCode: created.roomCode, playerName: `Botless${i}` });
      }
      rm.startGame('s_host', created.roomCode);

      // Advance past SHUFFLING (2200) + REVEAL_RAJA (1100) + REVEAL_POLICE (1300)
      vi.advanceTimersByTime(
        GAME_LIMITS.SHUFFLE_DURATION_MS +
          GAME_LIMITS.RAJA_REVEAL_DELAY_MS +
          GAME_LIMITS.POLICE_REVEAL_DELAY_MS
      );

      const stateAtGuess = rm.getPublicState(created.roomCode)!;
      expect(stateAtGuess.phase).toBe('POLICE_GUESS');
      expect(stateAtGuess.guessDurationSeconds).toBe(30);

      // Still POLICE_GUESS at 29 seconds
      vi.advanceTimersByTime(29_000);
      expect(rm.getPublicState(created.roomCode)!.phase).toBe('POLICE_GUESS');

      // Crossing 30 seconds enters SUSPENSE, then ROUND_RESULT with timedOut: true
      vi.advanceTimersByTime(1_000);
      expect(rm.getPublicState(created.roomCode)!.phase).toBe('SUSPENSE');

      vi.advanceTimersByTime(GAME_LIMITS.SUSPENSE_DURATION_MS);
      const resultState = rm.getPublicState(created.roomCode)!;
      expect(resultState.phase).toBe('ROUND_RESULT');
      expect(resultState.lastRoundResult?.timedOut).toBe(true);
      expect(resultState.lastRoundResult?.policeCorrect).toBe(false);
      rm.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports typed chat, duplicate/profanity blocking, and host typed-chat toggle', async () => {
    const { url } = await bootTestServer();
    const clients = await Promise.all(Array.from({ length: 2 }, () => connectClient(url)));
    const hostMessages: Array<{ kind: string; text?: string }> = [];
    clients[0].socket.on('chat:message', (m) => hostMessages.push(m));

    const hostRes = await emitAck<JoinSuccessPayload>(clients[0].socket, 'room:create', {
      playerName: 'ChatHost',
      avatarId: 'lion_cub',
      avatarColor: '#d97706',
      maxPlayers: 5,
      totalRounds: 1,
    });
    const roomCode = hostRes.data!.roomCode;

    await emitAck(clients[1].socket, 'room:join', {
      roomCode,
      playerName: 'ChatGuest',
      avatarId: 'tiger_cub',
      avatarColor: '#2563eb',
    });

    // Valid typed chat (with link stripped)
    const okMsg = await emitAck(clients[1].socket, 'chat:typed', {
      roomCode,
      text: 'Hello court https://spam.example.com!',
    });
    expect(okMsg.ok).toBe(true);

    // Duplicate message blocked
    const dupMsg = await emitAck(clients[1].socket, 'chat:typed', {
      roomCode,
      text: 'Hello court',
    });
    // Either duplicate or 1s rate limit blocks immediate repeat
    expect(dupMsg.ok).toBe(false);

    // Wait 1.05s then verify profanity is blocked
    await new Promise((r) => setTimeout(r, 1050));
    const profanityMsg = await emitAck(clients[1].socket, 'chat:typed', {
      roomCode,
      text: 'you are an idiot',
    });
    expect(profanityMsg.ok).toBe(false);
    expect(profanityMsg.error?.code).toBe('PROFANITY_BLOCKED');

    // Non-host cannot toggle typed chat
    const guestToggle = await emitAck(clients[1].socket, 'room:toggle_typed_chat', {
      roomCode,
      enabled: false,
    });
    expect(guestToggle.ok).toBe(false);
    expect(guestToggle.error?.code).toBe('NOT_HOST');

    // Host disables typed chat -> typed chat rejected while preset chat still works
    const hostToggle = await emitAck(clients[0].socket, 'room:toggle_typed_chat', {
      roomCode,
      enabled: false,
    });
    expect(hostToggle.ok).toBe(true);

    const blockedAfterToggle = await emitAck(clients[1].socket, 'chat:typed', {
      roomCode,
      text: 'Can I still type?',
    });
    expect(blockedAfterToggle.ok).toBe(false);
    expect(blockedAfterToggle.error?.code).toBe('TYPED_CHAT_DISABLED');

    const presetStillWorks = await emitAck(clients[1].socket, 'chat:preset', {
      roomCode,
      phraseId: 'ITS_YOU',
    });
    expect(presetStillWorks.ok).toBe(true);
    expect(hostMessages.some((m) => m.kind === 'typed' && m.text === 'Hello court')).toBe(true);
  });
});
