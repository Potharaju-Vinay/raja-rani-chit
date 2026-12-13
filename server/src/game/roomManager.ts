import crypto from 'node:crypto';
import {
  AllowedReaction,
  AVATAR_COLORS,
  AVATAR_OPTIONS,
  AvatarColor,
  AvatarId,
  ChatBroadcastPayload,
  GAME_LIMITS,
  GameOverPayload,
  GamePhase,
  JoinSuccessPayload,
  PresetChatId,
  PrivateChit,
  PublicPlayer,
  PublicRoomState,
  ReactionBroadcastPayload,
  ROLES_CONFIG,
  RoleId,
  RoundResultPayload,
} from '@rrpc/shared';
import { Server } from 'socket.io';
import { ServerConfig } from '../config';
import { log } from '../logger';
import { containsProfanity } from '../security/profanity';
import { SocketRateLimiter } from '../security/rateLimiter';
import {
  assignRoles,
  computeFinalStandings,
  generateOpaqueId,
  generateRoomCode,
  scoreRound,
} from './engine';

const BOT_NAMES = [
  'Arjun (Bot)',
  'Meera (Bot)',
  'Vikram (Bot)',
  'Kavya (Bot)',
  'Kabir (Bot)',
  'Ananya (Bot)',
  'Dev (Bot)',
];

interface PlayerInternal {
  id: string;
  token: string;
  name: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  socketId: string | null;
  seatIndex: number;
  isBot: boolean;
  botFallback: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  score: number;
  lastRoundDelta?: number;
  policeCatches: number;
  fastCatches: number;
  chorEscapes: number;
  rajaCount: number;
}

interface RoomInternal {
  roomCode: string;
  phase: GamePhase;
  maxPlayers: number;
  totalRounds: number;
  currentRound: number;
  practiceMode: boolean;
  typedChatEnabled: boolean;
  hostPlayerId: string;
  players: PlayerInternal[];
  lastTypedMessages: Map<string, string>;
  currentRoles: Map<string, RoleId>;
  rajaPlayerId: string | null;
  policePlayerId: string | null;
  policeGuessTargetId: string | null;
  guessSubmittedThisRound: boolean;
  guessPhaseStartedAt: number | null;
  phaseEndsAt: number | null;
  lastRoundResult: RoundResultPayload | null;
  gameOver: GameOverPayload | null;
  lastActivityAt: number;
  phaseTimer: NodeJS.Timeout | null;
  revealTimer: NodeJS.Timeout | null;
  botGuessTimer: NodeJS.Timeout | null;
  disconnectTimers: Map<string, NodeJS.Timeout>;
}

export class GameError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'GameError';
  }
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomInternal>();
  private readonly socketToSession = new Map<string, { roomCode: string; playerId: string }>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly io: Server,
    private readonly config: ServerConfig,
    private readonly rateLimiter?: SocketRateLimiter
  ) {}

  public startCleanupSweep(): void {
    if (this.cleanupInterval) return;
    this.cleanupInterval = setInterval(() => {
      this.sweepInactiveRooms();
    }, 60_000);
    this.cleanupInterval.unref();
  }

  public stop(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
    this.socketToSession.clear();
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getSessionForSocket(socketId: string): { roomCode: string; playerId: string } | undefined {
    return this.socketToSession.get(socketId);
  }

  public getPublicState(roomCode: string): PublicRoomState | null {
    const room = this.rooms.get(roomCode);
    return room ? this.buildPublicRoomState(room) : null;
  }

  private getTimingMs() {
    const fast = this.config.FAST_TIMERS === 'true';
    return {
      shuffleMs: fast ? 70 : GAME_LIMITS.SHUFFLE_DURATION_MS,
      rajaRevealDelayMs: fast ? 50 : GAME_LIMITS.RAJA_REVEAL_DELAY_MS,
      policeRevealDelayMs: fast ? 50 : GAME_LIMITS.POLICE_REVEAL_DELAY_MS,
      guessSeconds: fast ? 2 : GAME_LIMITS.POLICE_GUESS_SECONDS,
      suspenseMs: fast ? 60 : GAME_LIMITS.SUSPENSE_DURATION_MS,
      resultAutoAdvanceMs: fast ? 350 : GAME_LIMITS.ROUND_RESULT_AUTO_ADVANCE_MS,
      botGuessMinMs: fast ? 40 : 2200,
      botGuessMaxMs: fast ? 90 : 4800,
    };
  }

  public createRoom(
    socketId: string,
    params: {
      playerName: string;
      avatarId?: AvatarId;
      avatarColor?: AvatarColor;
      maxPlayers: number;
      totalRounds: number;
      practiceMode: boolean;
    }
  ): JoinSuccessPayload {
    if (this.rooms.size >= this.config.MAX_ROOMS) {
      throw new GameError('SERVER_FULL', 'Server has reached maximum concurrent rooms');
    }

    // Leave previous room if socket was in one
    this.leaveBySocket(socketId);

    const existingCodes = new Set(this.rooms.keys());
    const roomCode = generateRoomCode(existingCodes);
    const hostId = `p_${generateOpaqueId(8)}`;
    const hostToken = generateOpaqueId(24);

    const hostPlayer: PlayerInternal = {
      id: hostId,
      token: hostToken,
      name: params.playerName,
      avatarId: params.avatarId ?? 'lion_cub',
      avatarColor: params.avatarColor ?? '#d97706',
      socketId,
      seatIndex: 0,
      isBot: false,
      botFallback: false,
      connected: true,
      disconnectedAt: null,
      score: 0,
      policeCatches: 0,
      fastCatches: 0,
      chorEscapes: 0,
      rajaCount: 0,
    };

    const room: RoomInternal = {
      roomCode,
      phase: 'LOBBY',
      maxPlayers: params.maxPlayers,
      totalRounds: params.totalRounds,
      currentRound: 0,
      practiceMode: params.practiceMode,
      typedChatEnabled: true,
      hostPlayerId: hostId,
      players: [hostPlayer],
      lastTypedMessages: new Map(),
      currentRoles: new Map(),
      rajaPlayerId: null,
      policePlayerId: null,
      policeGuessTargetId: null,
      guessSubmittedThisRound: false,
      guessPhaseStartedAt: null,
      phaseEndsAt: null,
      lastRoundResult: null,
      gameOver: null,
      lastActivityAt: Date.now(),
      phaseTimer: null,
      revealTimer: null,
      botGuessTimer: null,
      disconnectTimers: new Map(),
    };

    if (params.practiceMode) {
      this.fillRoomWithBots(room);
    }

    this.rooms.set(roomCode, room);
    this.socketToSession.set(socketId, { roomCode, playerId: hostId });

    log('info', 'room_created', { roomCode, maxPlayers: params.maxPlayers, totalRounds: params.totalRounds, practiceMode: params.practiceMode });

    return {
      roomCode,
      playerId: hostId,
      playerToken: hostToken,
      roomState: this.buildPublicRoomState(room),
      privateChit: null,
    };
  }

  public joinRoom(
    socketId: string,
    params: { roomCode: string; playerName: string; avatarId?: AvatarId; avatarColor?: AvatarColor }
  ): JoinSuccessPayload {
    const room = this.rooms.get(params.roomCode);
    if (!room) {
      throw new GameError('ROOM_NOT_FOUND', 'Room not found or has expired');
    }
    if (room.phase !== 'LOBBY') {
      throw new GameError('GAME_ALREADY_STARTED', 'Game has already started');
    }

    // Check if socket already in this room
    const existingSession = this.socketToSession.get(socketId);
    if (existingSession?.roomCode === params.roomCode) {
      const existingPlayer = room.players.find((p) => p.id === existingSession.playerId);
      if (existingPlayer) {
        return {
          roomCode: room.roomCode,
          playerId: existingPlayer.id,
          playerToken: existingPlayer.token,
          roomState: this.buildPublicRoomState(room),
          privateChit: null,
        };
      }
    }

    if (room.players.length >= room.maxPlayers) {
      throw new GameError('ROOM_FULL', 'Room is already full');
    }

    const nameTaken = room.players.some(
      (p) => p.name.toLowerCase() === params.playerName.toLowerCase()
    );
    if (nameTaken) {
      throw new GameError('NAME_TAKEN', 'That name is already taken in this room');
    }

    this.leaveBySocket(socketId);

    const playerId = `p_${generateOpaqueId(8)}`;
    const playerToken = generateOpaqueId(24);
    const player: PlayerInternal = {
      id: playerId,
      token: playerToken,
      name: params.playerName,
      avatarId: params.avatarId ?? AVATAR_OPTIONS[room.players.length % AVATAR_OPTIONS.length].id,
      avatarColor: params.avatarColor ?? AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
      socketId,
      seatIndex: room.players.length,
      isBot: false,
      botFallback: false,
      connected: true,
      disconnectedAt: null,
      score: 0,
      policeCatches: 0,
      fastCatches: 0,
      chorEscapes: 0,
      rajaCount: 0,
    };

    room.players.push(player);
    room.lastActivityAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: room.roomCode, playerId });

    this.broadcastRoomState(room);
    log('info', 'player_joined', { roomCode: room.roomCode, playerCount: room.players.length });

    return {
      roomCode: room.roomCode,
      playerId,
      playerToken,
      roomState: this.buildPublicRoomState(room),
      privateChit: null,
    };
  }

  public rejoinRoom(
    socketId: string,
    params: { roomCode: string; playerToken: string }
  ): JoinSuccessPayload {
    const room = this.rooms.get(params.roomCode);
    if (!room) {
      throw new GameError('ROOM_NOT_FOUND', 'Room not found or has expired');
    }

    const player = room.players.find((p) => !p.isBot && p.token === params.playerToken);
    if (!player) {
      throw new GameError('INVALID_SESSION', 'Could not verify your seat in this room');
    }

    const prevTimer = room.disconnectTimers.get(player.id);
    if (prevTimer) {
      clearTimeout(prevTimer);
      room.disconnectTimers.delete(player.id);
    }

    // Clean up any stale socket mapping
    if (player.socketId && player.socketId !== socketId) {
      this.socketToSession.delete(player.socketId);
    }

    player.socketId = socketId;
    player.connected = true;
    player.botFallback = false;
    player.disconnectedAt = null;
    room.lastActivityAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: room.roomCode, playerId: player.id });

    const privateChit = this.getPrivateChitForPlayer(room, player.id);
    this.broadcastRoomState(room);
    log('info', 'player_rejoined', { roomCode: room.roomCode, phase: room.phase });

    return {
      roomCode: room.roomCode,
      playerId: player.id,
      playerToken: player.token,
      roomState: this.buildPublicRoomState(room),
      privateChit,
    };
  }

  public fillBots(socketId: string, roomCode: string): PublicRoomState {
    const { room, player } = this.requirePlayer(socketId, roomCode);
    if (room.hostPlayerId !== player.id) {
      throw new GameError('NOT_HOST', 'Only the host can add practice bots');
    }
    if (room.phase !== 'LOBBY') {
      throw new GameError('INVALID_PHASE', 'Bots can only be added in the lobby');
    }
    room.practiceMode = true;
    this.fillRoomWithBots(room);
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return this.buildPublicRoomState(room);
  }

  public startGame(socketId: string, roomCode: string): void {
    const { room, player } = this.requirePlayer(socketId, roomCode);
    if (room.hostPlayerId !== player.id) {
      throw new GameError('NOT_HOST', 'Only the host can start the game');
    }
    if (room.phase !== 'LOBBY') {
      throw new GameError('INVALID_PHASE', 'Game has already started');
    }
    if (room.players.length < room.maxPlayers) {
      throw new GameError(
        'NOT_ENOUGH_PLAYERS',
        `Waiting for ${room.maxPlayers - room.players.length} more player(s)`
      );
    }

    room.currentRound = 0;
    room.lastRoundResult = null;
    room.gameOver = null;
    room.lastActivityAt = Date.now();
    this.startNextRound(room);
  }

  public submitPoliceGuess(
    socketId: string,
    params: { roomCode: string; roundNumber: number; targetPlayerId: string }
  ): void {
    const { room, player } = this.requirePlayer(socketId, params.roomCode);
    this.processPoliceGuess(room, player.id, params.roundNumber, params.targetPlayerId);
  }

  public advanceRound(socketId: string, roomCode: string): void {
    const { room, player } = this.requirePlayer(socketId, roomCode);
    if (room.hostPlayerId !== player.id) {
      throw new GameError('NOT_HOST', 'Only the host can advance to the next round');
    }
    if (room.phase !== 'ROUND_RESULT') {
      throw new GameError('INVALID_PHASE', 'Cannot advance round right now');
    }
    this.clearPhaseAndRevealTimers(room);
    this.proceedAfterRoundResult(room);
  }

  public playAgain(socketId: string, roomCode: string): void {
    const { room, player } = this.requirePlayer(socketId, roomCode);
    if (room.hostPlayerId !== player.id) {
      throw new GameError('NOT_HOST', 'Only the host can restart the room');
    }
    if (room.phase !== 'GAME_OVER') {
      throw new GameError('INVALID_PHASE', 'Play Again is only available after the game ends');
    }

    this.clearPhaseAndRevealTimers(room);
    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.currentRoles.clear();
    room.rajaPlayerId = null;
    room.policePlayerId = null;
    room.policeGuessTargetId = null;
    room.guessSubmittedThisRound = false;
    room.guessPhaseStartedAt = null;
    room.phaseEndsAt = null;
    room.lastRoundResult = null;
    room.gameOver = null;
    room.lastActivityAt = Date.now();

    for (const p of room.players) {
      p.score = 0;
      p.lastRoundDelta = undefined;
      p.policeCatches = 0;
      p.fastCatches = 0;
      p.chorEscapes = 0;
      p.rajaCount = 0;
    }

    this.broadcastRoomState(room);
    log('info', 'room_restarted', { roomCode: room.roomCode });
  }

  public toggleTypedChat(socketId: string, roomCode: string, enabled: boolean): PublicRoomState {
    const { room, player } = this.requirePlayer(socketId, roomCode);
    if (room.hostPlayerId !== player.id) {
      throw new GameError('NOT_HOST', 'Only the host can toggle typed chat');
    }
    room.typedChatEnabled = enabled;
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return this.buildPublicRoomState(room);
  }

  public sendPresetChat(
    socketId: string,
    params: { roomCode: string; phraseId: PresetChatId }
  ): ChatBroadcastPayload {
    const { room, player } = this.requirePlayer(socketId, params.roomCode);
    room.lastActivityAt = Date.now();
    const payload: ChatBroadcastPayload = {
      id: generateOpaqueId(6),
      kind: 'preset',
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      avatarColor: player.avatarColor,
      phraseId: params.phraseId,
      timestamp: Date.now(),
    };
    this.io.to(room.roomCode).emit('chat:message', payload);
    return payload;
  }

  public sendTypedChat(
    socketId: string,
    params: { roomCode: string; text: string }
  ): ChatBroadcastPayload {
    const { room, player } = this.requirePlayer(socketId, params.roomCode);
    if (!room.typedChatEnabled) {
      throw new GameError('TYPED_CHAT_DISABLED', 'Typed chat is disabled by the host');
    }

    if (this.rateLimiter) {
      const rate = this.rateLimiter.consumeTypedChat(player.id);
      if (!rate.ok) {
        throw new GameError('CHAT_RATE_LIMITED', rate.reason || 'Too many messages');
      }
    }

    const prevText = room.lastTypedMessages.get(player.id);
    if (prevText && prevText.toLowerCase() === params.text.toLowerCase()) {
      throw new GameError('DUPLICATE_MESSAGE', 'Please do not repeat the exact same message');
    }

    if (containsProfanity(params.text)) {
      throw new GameError('PROFANITY_BLOCKED', 'Please keep chat friendly and respectful');
    }

    room.lastTypedMessages.set(player.id, params.text);
    room.lastActivityAt = Date.now();

    const payload: ChatBroadcastPayload = {
      id: generateOpaqueId(6),
      kind: 'typed',
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      avatarColor: player.avatarColor,
      text: params.text,
      timestamp: Date.now(),
    };
    this.io.to(room.roomCode).emit('chat:message', payload);
    return payload;
  }

  public sendReaction(
    socketId: string,
    params: { roomCode: string; emoji: AllowedReaction }
  ): ReactionBroadcastPayload {
    const { room, player } = this.requirePlayer(socketId, params.roomCode);
    room.lastActivityAt = Date.now();
    const payload: ReactionBroadcastPayload = {
      id: generateOpaqueId(6),
      playerId: player.id,
      playerName: player.name,
      emoji: params.emoji,
      timestamp: Date.now(),
    };
    this.io.to(room.roomCode).emit('chat:reaction', payload);
    return payload;
  }

  public leaveBySocket(socketId: string): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;
    this.socketToSession.delete(socketId);

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === session.playerId);
    if (idx === -1) return;

    const leavingPlayer = room.players[idx];
    const timer = room.disconnectTimers.get(leavingPlayer.id);
    if (timer) {
      clearTimeout(timer);
      room.disconnectTimers.delete(leavingPlayer.id);
    }

    if (room.phase === 'LOBBY') {
      room.players.splice(idx, 1);
      room.players.forEach((p, i) => {
        p.seatIndex = i;
      });
    } else {
      leavingPlayer.connected = false;
      leavingPlayer.socketId = null;
      leavingPlayer.botFallback = true;
    }

    const connectedHumans = room.players.filter((p) => !p.isBot && p.connected);
    if (connectedHumans.length === 0) {
      this.destroyRoom(room.roomCode, 'all_players_left');
      return;
    }

    if (room.hostPlayerId === leavingPlayer.id) {
      room.hostPlayerId = connectedHumans[0].id;
      log('info', 'host_transferred', { roomCode: room.roomCode });
    }

    if (
      room.phase === 'POLICE_GUESS' &&
      room.policePlayerId === leavingPlayer.id &&
      !room.guessSubmittedThisRound
    ) {
      this.scheduleBotPoliceGuess(room);
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  public handleDisconnect(socketId: string): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;
    this.socketToSession.delete(socketId);

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return;

    // Ignore stale socket disconnect if player already reconnected on a new socket
    if (player.socketId && player.socketId !== socketId) {
      return;
    }

    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();
    this.broadcastRoomState(room);

    const existingTimer = room.disconnectTimers.get(player.id);
    if (existingTimer) clearTimeout(existingTimer);

    const graceTimer = setTimeout(() => {
      room.disconnectTimers.delete(player.id);
      if (!this.rooms.has(room.roomCode) || player.connected) return;

      if (room.phase === 'LOBBY') {
        const idx = room.players.findIndex((p) => p.id === player.id);
        if (idx !== -1) {
          room.players.splice(idx, 1);
          room.players.forEach((p, i) => {
            p.seatIndex = i;
          });
        }
      } else {
        // Mid-game drop: allow bots to act for this seat if needed while keeping token for late rejoin
        player.botFallback = true;
      }

      const connectedHumans = room.players.filter((p) => !p.isBot && p.connected);
      if (connectedHumans.length === 0) {
        this.destroyRoom(room.roomCode, 'disconnect_grace_expired');
        return;
      }

      if (room.hostPlayerId === player.id) {
        room.hostPlayerId = connectedHumans[0].id;
        log('info', 'host_transferred_grace', { roomCode: room.roomCode });
      }

      if (
        room.phase === 'POLICE_GUESS' &&
        room.policePlayerId === player.id &&
        !room.guessSubmittedThisRound
      ) {
        this.scheduleBotPoliceGuess(room);
      }

      this.broadcastRoomState(room);
    }, this.config.RECONNECT_GRACE_MS);

    graceTimer.unref();
    room.disconnectTimers.set(player.id, graceTimer);
  }

  private fillRoomWithBots(room: RoomInternal): void {
    let botIndex = 0;
    while (room.players.length < room.maxPlayers) {
      const candidateName = BOT_NAMES[botIndex % BOT_NAMES.length];
      botIndex++;
      const exists = room.players.some(
        (p) => p.name.toLowerCase() === candidateName.toLowerCase()
      );
      const name = exists ? `Bot ${room.players.length + 1}` : candidateName;

      room.players.push({
        id: `bot_${generateOpaqueId(6)}`,
        token: generateOpaqueId(16),
        name,
        avatarId: AVATAR_OPTIONS[(room.players.length + 1) % AVATAR_OPTIONS.length].id,
        avatarColor: AVATAR_COLORS[(room.players.length + 1) % AVATAR_COLORS.length],
        socketId: null,
        seatIndex: room.players.length,
        isBot: true,
        botFallback: false,
        connected: true,
        disconnectedAt: null,
        score: 0,
        policeCatches: 0,
        fastCatches: 0,
        chorEscapes: 0,
        rajaCount: 0,
      });
    }
  }

  private startNextRound(room: RoomInternal): void {
    this.clearPhaseAndRevealTimers(room);
    room.currentRound += 1;
    room.phase = 'SHUFFLING';
    room.rajaPlayerId = null;
    room.policePlayerId = null;
    room.policeGuessTargetId = null;
    room.guessSubmittedThisRound = false;
    room.guessPhaseStartedAt = null;
    room.lastRoundResult = null;

    for (const p of room.players) {
      p.lastRoundDelta = undefined;
    }

    const playerIds = room.players.map((p) => p.id);
    room.currentRoles = assignRoles(playerIds);

    for (const p of room.players) {
      if (room.currentRoles.get(p.id) === 'RAJA') {
        p.rajaCount += 1;
      }
    }

    const timing = this.getTimingMs();
    room.phaseEndsAt = Date.now() + timing.shuffleMs;
    room.lastActivityAt = Date.now();

    // Broadcast SHUFFLING without ANY roles
    this.broadcastRoomState(room);

    // Send private chit ONLY to each player's individual socket
    for (const player of room.players) {
      if (!player.isBot && player.connected && player.socketId) {
        const chit = this.getPrivateChitForPlayer(room, player.id);
        if (chit) {
          this.io.to(player.socketId).emit('round:your_chit', chit);
        }
      }
    }

    room.phaseTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      this.enterRajaReveal(room);
    }, timing.shuffleMs);
    room.phaseTimer.unref();
  }

  private enterRajaReveal(room: RoomInternal): void {
    const raja = room.players.find((p) => room.currentRoles.get(p.id) === 'RAJA');
    if (!raja) return;

    room.phase = 'REVEAL_RAJA';
    room.rajaPlayerId = raja.id;
    const timing = this.getTimingMs();
    room.phaseEndsAt = Date.now() + timing.rajaRevealDelayMs;
    this.broadcastRoomState(room);

    room.revealTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      this.enterPoliceReveal(room);
    }, timing.rajaRevealDelayMs);
    room.revealTimer.unref();
  }

  private enterPoliceReveal(room: RoomInternal): void {
    const police = room.players.find((p) => room.currentRoles.get(p.id) === 'POLICE');
    if (!police) return;

    room.phase = 'REVEAL_POLICE';
    room.policePlayerId = police.id;
    const timing = this.getTimingMs();
    room.phaseEndsAt = Date.now() + timing.policeRevealDelayMs;
    this.broadcastRoomState(room);

    room.revealTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      this.enterPoliceGuess(room);
    }, timing.policeRevealDelayMs);
    room.revealTimer.unref();
  }

  private enterPoliceGuess(room: RoomInternal): void {
    room.phase = 'POLICE_GUESS';
    const timing = this.getTimingMs();
    const guessWindowMs = timing.guessSeconds * 1000;
    room.guessPhaseStartedAt = Date.now();
    room.phaseEndsAt = room.guessPhaseStartedAt + guessWindowMs;
    this.broadcastRoomState(room);

    // Timeout handler: if Police does not guess in 20s, treat as wrong guess
    room.phaseTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      if (room.phase === 'POLICE_GUESS' && !room.guessSubmittedThisRound) {
        this.finalizePoliceGuess(room, null, true);
      }
    }, guessWindowMs);
    room.phaseTimer.unref();

    const policePlayer = room.players.find((p) => p.id === room.policePlayerId);
    if (policePlayer && (policePlayer.isBot || policePlayer.botFallback)) {
      this.scheduleBotPoliceGuess(room);
    }
  }

  private scheduleBotPoliceGuess(room: RoomInternal): void {
    if (room.botGuessTimer) {
      clearTimeout(room.botGuessTimer);
      room.botGuessTimer = null;
    }
    const policeId = room.policePlayerId;
    if (!policeId || room.guessSubmittedThisRound || room.phase !== 'POLICE_GUESS') return;

    const candidates = room.players.filter(
      (p) => p.id !== policeId && p.id !== room.rajaPlayerId
    );
    if (candidates.length === 0) return;

    const timing = this.getTimingMs();
    const delay =
      timing.botGuessMinMs +
      crypto.randomInt(0, Math.max(1, timing.botGuessMaxMs - timing.botGuessMinMs));

    room.botGuessTimer = setTimeout(() => {
      room.botGuessTimer = null;
      if (!this.rooms.has(room.roomCode)) return;
      if (room.phase !== 'POLICE_GUESS' || room.guessSubmittedThisRound) return;
      const target = candidates[crypto.randomInt(0, candidates.length)];
      this.processPoliceGuess(room, policeId, room.currentRound, target.id);
    }, delay);
    room.botGuessTimer.unref();
  }

  private processPoliceGuess(
    room: RoomInternal,
    actorPlayerId: string,
    roundNumber: number,
    targetPlayerId: string
  ): void {
    if (room.phase !== 'POLICE_GUESS') {
      throw new GameError('INVALID_PHASE', 'Police can only guess during the guessing phase');
    }
    if (roundNumber !== room.currentRound) {
      throw new GameError('STALE_ROUND', 'Guess is for a different round');
    }
    if (room.policePlayerId !== actorPlayerId) {
      throw new GameError('NOT_POLICE', 'Only the Police can submit a guess');
    }
    if (room.guessSubmittedThisRound) {
      throw new GameError('ALREADY_GUESSED', 'Police has already guessed this round');
    }
    if (targetPlayerId === actorPlayerId) {
      throw new GameError('INVALID_TARGET', 'Police cannot accuse themselves');
    }
    if (targetPlayerId === room.rajaPlayerId) {
      throw new GameError('INVALID_TARGET', 'The Raja is already revealed and cannot be the Chor');
    }
    const targetExists = room.players.some((p) => p.id === targetPlayerId);
    if (!targetExists) {
      throw new GameError('PLAYER_NOT_FOUND', 'Target player does not exist in this room');
    }

    this.finalizePoliceGuess(room, targetPlayerId, false);
  }

  private finalizePoliceGuess(
    room: RoomInternal,
    targetPlayerId: string | null,
    timedOut: boolean
  ): void {
    room.guessSubmittedThisRound = true;
    room.policeGuessTargetId = targetPlayerId;
    this.clearPhaseAndRevealTimers(room);

    const timing = this.getTimingMs();
    room.phase = 'SUSPENSE';
    room.phaseEndsAt = Date.now() + timing.suspenseMs;
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);

    room.phaseTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      this.enterRoundResult(room, targetPlayerId, timedOut);
    }, timing.suspenseMs);
    room.phaseTimer.unref();
  }

  private enterRoundResult(
    room: RoomInternal,
    guessedPlayerId: string | null,
    timedOut: boolean
  ): void {
    const scoringInput = room.players.map((p) => {
      const roleId = room.currentRoles.get(p.id);
      if (!roleId) {
        throw new Error(`Missing role for player ${p.id}`);
      }
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        avatarColor: p.avatarColor,
        currentScore: p.score,
        roleId,
      };
    });

    const output = scoreRound(scoringInput, guessedPlayerId, timedOut);
    const guessElapsedMs = room.guessPhaseStartedAt ? Date.now() - room.guessPhaseStartedAt : 99999;

    for (const player of room.players) {
      player.score = output.updatedScores.get(player.id) ?? player.score;
      player.lastRoundDelta = output.roundDeltas.get(player.id) ?? 0;

      if (player.id === output.policePlayerId && output.policeCorrect) {
        player.policeCatches += 1;
        if (guessElapsedMs <= 6000) {
          player.fastCatches += 1;
        }
      }
      if (player.id === output.chorPlayerId && !output.policeCorrect) {
        player.chorEscapes += 1;
      }
    }

    const result: RoundResultPayload = {
      roundNumber: room.currentRound,
      totalRounds: room.totalRounds,
      policePlayerId: output.policePlayerId,
      chorPlayerId: output.chorPlayerId,
      guessedPlayerId,
      policeCorrect: output.policeCorrect,
      timedOut,
      mvpPlayerId: output.mvpPlayerId,
      mvpReason: output.mvpReason,
      reveals: output.reveals,
    };

    const timing = this.getTimingMs();
    room.phase = 'ROUND_RESULT';
    room.lastRoundResult = result;
    room.phaseEndsAt = Date.now() + timing.resultAutoAdvanceMs;
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);

    room.phaseTimer = setTimeout(() => {
      if (!this.rooms.has(room.roomCode)) return;
      this.proceedAfterRoundResult(room);
    }, timing.resultAutoAdvanceMs);
    room.phaseTimer.unref();
  }

  private proceedAfterRoundResult(room: RoomInternal): void {
    if (room.currentRound < room.totalRounds) {
      this.startNextRound(room);
      return;
    }

    const { podium, standings } = computeFinalStandings(
      room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        avatarColor: p.avatarColor,
        score: p.score,
        isBot: p.isBot,
        policeCatches: p.policeCatches,
        fastCatches: p.fastCatches,
        chorEscapes: p.chorEscapes,
        rajaCount: p.rajaCount,
      }))
    );

    room.phase = 'GAME_OVER';
    room.phaseEndsAt = null;
    room.gameOver = {
      roomCode: room.roomCode,
      totalRounds: room.totalRounds,
      podium,
      standings,
    };
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    log('info', 'game_finished', { roomCode: room.roomCode, totalRounds: room.totalRounds });
  }

  private getPrivateChitForPlayer(room: RoomInternal, playerId: string): PrivateChit | null {
    if (room.phase === 'LOBBY' || room.currentRound === 0) return null;
    const roleId = room.currentRoles.get(playerId);
    if (!roleId) return null;
    return {
      roundNumber: room.currentRound,
      roleId,
      points: ROLES_CONFIG[roleId].points,
    };
  }

  private buildPublicRoomState(room: RoomInternal): PublicRoomState {
    const revealAll = room.phase === 'ROUND_RESULT' || room.phase === 'GAME_OVER';
    const revealRaja =
      revealAll ||
      room.phase === 'REVEAL_RAJA' ||
      room.phase === 'REVEAL_POLICE' ||
      room.phase === 'POLICE_GUESS' ||
      room.phase === 'SUSPENSE';
    const revealPolice =
      revealAll ||
      room.phase === 'REVEAL_POLICE' ||
      room.phase === 'POLICE_GUESS' ||
      room.phase === 'SUSPENSE';

    const players: PublicPlayer[] = room.players.map((p) => {
      const assignedRole = room.currentRoles.get(p.id);
      let revealedRole: RoleId | undefined;
      if (revealAll && assignedRole) {
        revealedRole = assignedRole;
      } else if (revealRaja && p.id === room.rajaPlayerId) {
        revealedRole = 'RAJA';
      } else if (revealPolice && p.id === room.policePlayerId) {
        revealedRole = 'POLICE';
      }

      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        avatarColor: p.avatarColor,
        seatIndex: p.seatIndex,
        isHost: p.id === room.hostPlayerId,
        isBot: p.isBot || p.botFallback,
        connected: p.connected,
        score: p.score,
        ...(revealedRole !== undefined ? { revealedRole } : {}),
        ...(revealAll && p.lastRoundDelta !== undefined ? { lastRoundDelta: p.lastRoundDelta } : {}),
      };
    });

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      maxPlayers: room.maxPlayers,
      totalRounds: room.totalRounds,
      currentRound: room.currentRound,
      practiceMode: room.practiceMode,
      typedChatEnabled: room.typedChatEnabled,
      hostPlayerId: room.hostPlayerId,
      rajaPlayerId: revealRaja ? room.rajaPlayerId : null,
      policePlayerId: revealPolice ? room.policePlayerId : null,
      policeGuessTargetId:
        room.phase === 'SUSPENSE' || revealAll ? room.policeGuessTargetId : null,
      phaseEndsAt: room.phaseEndsAt,
      guessDurationSeconds: this.getTimingMs().guessSeconds,
      players,
      lastRoundResult: revealAll ? room.lastRoundResult : null,
      gameOver: room.phase === 'GAME_OVER' ? room.gameOver : null,
    };
  }

  private broadcastRoomState(room: RoomInternal): void {
    this.io.to(room.roomCode).emit('room:state', this.buildPublicRoomState(room));
  }

  private requirePlayer(
    socketId: string,
    roomCode: string
  ): { room: RoomInternal; player: PlayerInternal } {
    const session = this.socketToSession.get(socketId);
    if (!session || session.roomCode !== roomCode) {
      throw new GameError('UNAUTHORIZED', 'You are not a member of this room');
    }
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new GameError('ROOM_NOT_FOUND', 'Room not found or has expired');
    }
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) {
      throw new GameError('PLAYER_NOT_FOUND', 'Player not found in room');
    }
    return { room, player };
  }

  private clearPhaseAndRevealTimers(room: RoomInternal): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = null;
    }
    if (room.botGuessTimer) {
      clearTimeout(room.botGuessTimer);
      room.botGuessTimer = null;
    }
  }

  private clearRoomTimers(room: RoomInternal): void {
    this.clearPhaseAndRevealTimers(room);
    for (const timer of room.disconnectTimers.values()) {
      clearTimeout(timer);
    }
    room.disconnectTimers.clear();
  }

  private destroyRoom(roomCode: string, reason: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    this.clearRoomTimers(room);
    room.lastTypedMessages.clear();
    for (const p of room.players) {
      this.rateLimiter?.clearPlayerChatWindow(p.id);
      if (p.socketId) {
        this.socketToSession.delete(p.socketId);
      }
    }
    this.rooms.delete(roomCode);
    log('info', 'room_destroyed', { roomCode, reason });
  }

  public sweepInactiveRooms(): number {
    const cutoff = Date.now() - this.config.ROOM_INACTIVITY_TTL_MS;
    let removed = 0;
    for (const [roomCode, room] of this.rooms.entries()) {
      if (room.lastActivityAt < cutoff) {
        this.destroyRoom(roomCode, 'inactivity_ttl');
        removed++;
      }
    }
    return removed;
  }
}
