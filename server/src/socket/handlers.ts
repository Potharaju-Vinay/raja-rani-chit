import {
  CreateRoomSchema,
  JoinRoomSchema,
  NextRoundSchema,
  PoliceGuessSchema,
  PresetChatSchema,
  ReactionSchema,
  RejoinRoomSchema,
  RoomOnlySchema,
  StartGameSchema,
  ToggleTypedChatSchema,
  TypedChatSchema,
} from '@rrpc/shared';
import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { GameError, RoomManager } from '../game/roomManager';
import { log } from '../logger';
import { SocketRateLimiter } from '../security/rateLimiter';

type AckFn<T = unknown> = (response: { ok: boolean; data?: T; error?: { code: string; message: string } }) => void;

function safeAck(ack: unknown, payload: { ok: boolean; data?: unknown; error?: { code: string; message: string } }): void {
  if (typeof ack === 'function') {
    (ack as AckFn)(payload);
  }
}

export function getClientIp(socket: Socket, trustProxy: number): string {
  if (trustProxy > 0) {
    const forwarded = socket.handshake.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
  }
  return socket.handshake.address || 'unknown';
}

export function registerSocketHandlers(
  io: Server,
  roomManager: RoomManager,
  rateLimiter: SocketRateLimiter,
  trustProxy: number
): void {
  io.use((socket, next) => {
    const ip = getClientIp(socket, trustProxy);
    if (!rateLimiter.tryAcquireConnection(ip)) {
      log('warn', 'socket_connection_rate_limited');
      next(new Error('TOO_MANY_CONNECTIONS'));
      return;
    }
    socket.data.clientIp = ip;
    next();
  });

  io.on('connection', (socket) => {
    const ip: string = socket.data.clientIp || 'unknown';

    function handleEvent<TSchema extends z.ZodTypeAny>(
      eventName: string,
      schema: TSchema,
      handler: (data: z.infer<TSchema>) => unknown
    ) {
      socket.on(eventName, async (rawPayload: unknown, ack?: unknown) => {
        if (!rateLimiter.consumeEvent(socket.id, ip)) {
          log('warn', 'socket_event_rate_limited', { eventName });
          safeAck(ack, {
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Too many actions. Please slow down.' },
          });
          return;
        }

        const parsed = schema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck(ack, {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: parsed.error.issues[0]?.message || 'Invalid request payload',
            },
          });
          return;
        }

        try {
          const result = await handler(parsed.data);
          safeAck(ack, { ok: true, data: result });
        } catch (err) {
          if (err instanceof GameError) {
            safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
          } else {
            log('error', 'socket_handler_error', { eventName, err });
            safeAck(ack, {
              ok: false,
              error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' },
            });
          }
        }
      });
    }

    handleEvent('room:create', CreateRoomSchema, async (data) => {
      const prev = roomManager.getSessionForSocket(socket.id);
      if (prev) await socket.leave(prev.roomCode);

      const result = roomManager.createRoom(socket.id, data);
      await socket.join(result.roomCode);
      return result;
    });

    handleEvent('room:join', JoinRoomSchema, async (data) => {
      const prev = roomManager.getSessionForSocket(socket.id);
      if (prev && prev.roomCode !== data.roomCode) {
        await socket.leave(prev.roomCode);
      }

      const result = roomManager.joinRoom(socket.id, data);
      await socket.join(result.roomCode);
      return result;
    });

    handleEvent('room:rejoin', RejoinRoomSchema, async (data) => {
      const result = roomManager.rejoinRoom(socket.id, data);
      await socket.join(result.roomCode);
      return result;
    });

    handleEvent('room:add_bots', RoomOnlySchema, (data) => {
      return roomManager.fillBots(socket.id, data.roomCode);
    });

    handleEvent('room:start', StartGameSchema, (data) => {
      roomManager.startGame(socket.id, data.roomCode);
      return { started: true };
    });

    handleEvent('game:police_guess', PoliceGuessSchema, (data) => {
      roomManager.submitPoliceGuess(socket.id, data);
      return { accepted: true };
    });

    handleEvent('game:next_round', NextRoundSchema, (data) => {
      roomManager.advanceRound(socket.id, data.roomCode);
      return { advanced: true };
    });

    handleEvent('room:play_again', RoomOnlySchema, (data) => {
      roomManager.playAgain(socket.id, data.roomCode);
      return { reset: true };
    });

    handleEvent('chat:preset', PresetChatSchema, (data) => {
      return roomManager.sendPresetChat(socket.id, data);
    });

    handleEvent('chat:typed', TypedChatSchema, (data) => {
      return roomManager.sendTypedChat(socket.id, data);
    });

    handleEvent('room:toggle_typed_chat', ToggleTypedChatSchema, (data) => {
      return roomManager.toggleTypedChat(socket.id, data.roomCode, data.enabled);
    });

    handleEvent('chat:reaction', ReactionSchema, (data) => {
      return roomManager.sendReaction(socket.id, data);
    });

    handleEvent('room:leave', RoomOnlySchema, async (data) => {
      roomManager.leaveBySocket(socket.id);
      await socket.leave(data.roomCode);
      return { left: true };
    });

    socket.on('disconnect', () => {
      rateLimiter.releaseConnection(ip, socket.id);
      roomManager.handleDisconnect(socket.id);
    });
  });
}
