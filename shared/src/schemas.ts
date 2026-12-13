import { z } from 'zod';
import {
  ALLOWED_REACTIONS,
  AllowedReaction,
  AVATAR_COLORS,
  AVATAR_OPTIONS,
  AvatarColor,
  AvatarId,
  GAME_LIMITS,
  PRESET_CHAT_PHRASES,
  PresetChatId,
} from './constants';

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F]/g;

/**
 * Strips control characters, collapses whitespace, and trims user strings.
 */
export function sanitizeText(input: string): string {
  return input.replace(CONTROL_CHARS_RE, '').replace(/\s+/g, ' ').trim();
}

/**
 * Escapes HTML special characters for safe rendering in non-React contexts (e.g. canvas/export).
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const PlayerNameSchema = z
  .string()
  .transform(sanitizeText)
  .pipe(
    z
      .string()
      .min(GAME_LIMITS.MIN_NAME_LENGTH, `Name must be at least ${GAME_LIMITS.MIN_NAME_LENGTH} characters`)
      .max(GAME_LIMITS.MAX_NAME_LENGTH, `Name must be at most ${GAME_LIMITS.MAX_NAME_LENGTH} characters`)
      .refine((val) => /^[\p{L}\p{N} _.'-]+$/u.test(val), {
        message: 'Name contains unsupported characters',
      })
  );

export const RoomCodeSchema = z
  .string()
  .transform((v) => sanitizeText(v).toUpperCase())
  .pipe(
    z
      .string()
      .length(GAME_LIMITS.ROOM_CODE_LENGTH, `Room code must be ${GAME_LIMITS.ROOM_CODE_LENGTH} characters`)
      .regex(/^[A-Z0-9]+$/, 'Invalid room code format')
  );

export const PlayerTokenSchema = z.string().min(16).max(128).regex(/^[a-zA-Z0-9_-]+$/);

const AvatarIdSet = new Set<string>(AVATAR_OPTIONS.map((a) => a.id));
export const AvatarIdSchema = z
  .string()
  .refine((id): id is AvatarId => AvatarIdSet.has(id), 'Invalid avatar selection')
  .optional()
  .default('crown');

const AvatarColorSet = new Set<string>(AVATAR_COLORS);
export const AvatarColorSchema = z
  .string()
  .refine((c): c is AvatarColor => AvatarColorSet.has(c), 'Invalid avatar colour')
  .optional()
  .default('#d97706');

export const CreateRoomSchema = z.object({
  playerName: PlayerNameSchema,
  avatarId: AvatarIdSchema,
  avatarColor: AvatarColorSchema,
  maxPlayers: z.number().int().min(GAME_LIMITS.MIN_PLAYERS).max(GAME_LIMITS.MAX_PLAYERS),
  totalRounds: z.number().int().min(GAME_LIMITS.MIN_ROUNDS).max(GAME_LIMITS.MAX_ROUNDS),
  practiceMode: z.boolean().optional().default(false),
});

export const JoinRoomSchema = z.object({
  roomCode: RoomCodeSchema,
  playerName: PlayerNameSchema,
  avatarId: AvatarIdSchema,
  avatarColor: AvatarColorSchema,
});

export const RejoinRoomSchema = z.object({
  roomCode: RoomCodeSchema,
  playerToken: PlayerTokenSchema,
});

export const StartGameSchema = z.object({
  roomCode: RoomCodeSchema,
});

export const PoliceGuessSchema = z.object({
  roomCode: RoomCodeSchema,
  roundNumber: z.number().int().min(1).max(GAME_LIMITS.MAX_ROUNDS),
  targetPlayerId: z.string().min(4).max(64).regex(/^[a-zA-Z0-9_-]+$/),
});

export const NextRoundSchema = z.object({
  roomCode: RoomCodeSchema,
});

export const PresetChatIdSet = new Set<string>(PRESET_CHAT_PHRASES.map((p) => p.id));
export const PresetChatSchema = z.object({
  roomCode: RoomCodeSchema,
  phraseId: z.string().refine((id): id is PresetChatId => PresetChatIdSet.has(id), 'Invalid preset phrase'),
});

export const AllowedReactionSet = new Set<string>(ALLOWED_REACTIONS);
export const ReactionSchema = z.object({
  roomCode: RoomCodeSchema,
  emoji: z.string().refine((e): e is AllowedReaction => AllowedReactionSet.has(e), 'Invalid reaction'),
});

export const RoomOnlySchema = z.object({
  roomCode: RoomCodeSchema,
});
