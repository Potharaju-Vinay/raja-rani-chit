export const GAME_LIMITS = {
  MIN_PLAYERS: 5,
  MAX_PLAYERS: 8,
  MIN_ROUNDS: 1,
  MAX_ROUNDS: 20,
  MIN_NAME_LENGTH: 2,
  MAX_NAME_LENGTH: 20,
  ROOM_CODE_LENGTH: 6,
  POLICE_GUESS_SECONDS: 30,
  SHUFFLE_DURATION_MS: 2200,
  RAJA_REVEAL_DELAY_MS: 1100,
  POLICE_REVEAL_DELAY_MS: 1300,
  SUSPENSE_DURATION_MS: 1700,
  ROUND_RESULT_AUTO_ADVANCE_MS: 9000,
  MAX_SOCKET_PAYLOAD_BYTES: 4096,
} as const;

// Unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I, L)
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export const AVATAR_OPTIONS = [
  { id: 'crown', label: 'Royal Crown' },
  { id: 'tiger', label: 'Bengal Tiger' },
  { id: 'peacock', label: 'Peacock' },
  { id: 'lotus', label: 'Golden Lotus' },
  { id: 'shield', label: 'Sentinel' },
  { id: 'mask', label: 'Shadow' },
  { id: 'scroll', label: 'Scholar' },
  { id: 'diya', label: 'Temple Diya' },
] as const;

export type AvatarId = (typeof AVATAR_OPTIONS)[number]['id'];

export const AVATAR_COLORS = [
  '#d97706',
  '#db2777',
  '#2563eb',
  '#059669',
  '#7c3aed',
  '#dc2626',
] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];

export const PRESET_CHAT_PHRASES = [
  { id: 'NAMASTE', labelKey: 'chat.namaste', defaultText: 'Namaste everyone!' },
  { id: 'SUSPICIOUS', labelKey: 'chat.suspicious', defaultText: 'Looking very suspicious...' },
  { id: 'NOT_ME', labelKey: 'chat.notMe', defaultText: 'I am innocent, trust me!' },
  { id: 'GOOD_LUCK', labelKey: 'chat.goodLuck', defaultText: 'Good luck, Police!' },
  { id: 'NICE_CATCH', labelKey: 'chat.niceCatch', defaultText: 'What a catch!' },
  { id: 'ESCAPED', labelKey: 'chat.escaped', defaultText: 'The Chor slipped away!' },
  { id: 'HURRY_UP', labelKey: 'chat.hurryUp', defaultText: 'Tick-tock, decide fast!' },
  { id: 'GG', labelKey: 'chat.gg', defaultText: 'Well played!' },
] as const;

export type PresetChatId = (typeof PRESET_CHAT_PHRASES)[number]['id'];

export const ALLOWED_REACTIONS = ['👏', '😂', '🕵️', '👑', '🎭', '🔥', '😱', '🙏'] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];

export type SupportedLanguage = 'en' | 'te' | 'hi';

export type ThemeId = 'parchi' | 'neon' | 'dark';

export type AchievementId = 'MASTER_DETECTIVE' | 'SLIPPERY_CHOR' | 'LUCKY_RAJA';
