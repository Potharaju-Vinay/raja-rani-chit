export const GAME_LIMITS = {
  MIN_PLAYERS: 5,
  MAX_PLAYERS: 8,
  MIN_ROUNDS: 1,
  MAX_ROUNDS: 20,
  MIN_NAME_LENGTH: 2,
  MAX_NAME_LENGTH: 20,
  MAX_TYPED_CHAT_LENGTH: 120,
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
  { id: 'friend_braids', label: 'Asha' },
  { id: 'friend_beanie', label: 'Rohan' },
  { id: 'friend_bob', label: 'Meera' },
  { id: 'friend_beard', label: 'Vikram' },
  { id: 'lion_cub', label: 'Simha Cub' },
  { id: 'tiger_cub', label: 'Sheru Cub' },
  { id: 'peacock_royal', label: 'Mayur' },
  { id: 'monkey_detective', label: 'Detective Kapi' },
  { id: 'arcade_skater', label: 'Skater Dev' },
  { id: 'arcade_scholar', label: 'Scholar Kavya' },
  { id: 'arcade_dancer', label: 'Festival Tara' },
  { id: 'arcade_guard', label: 'Darban' },
  { id: 'fantasy_ninja', label: 'Shadow Spy' },
  { id: 'fantasy_mage', label: 'Royal Mage' },
  { id: 'fantasy_sun', label: 'Surya Spirit' },
  { id: 'fantasy_owl', label: 'Wise Owl' },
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
  { id: 'ITS_YOU', labelKey: 'chat.itsYou', defaultText: "It's you!" },
  { id: 'NOT_ME', labelKey: 'chat.notMe', defaultText: 'Not me!' },
  { id: 'TRUST_ME', labelKey: 'chat.trustMe', defaultText: 'Trust me' },
  { id: 'SUSPICIOUS', labelKey: 'chat.suspicious', defaultText: 'Hmm suspicious' },
  { id: 'GOOD_GUESS', labelKey: 'chat.goodGuess', defaultText: 'Good guess!' },
  { id: 'NICE_ROUND', labelKey: 'chat.niceRound', defaultText: 'Nice round!' },
  { id: 'NAMASTE', labelKey: 'chat.namaste', defaultText: 'Namaste everyone!' },
  { id: 'GG', labelKey: 'chat.gg', defaultText: 'Well played!' },
] as const;

export type PresetChatId = (typeof PRESET_CHAT_PHRASES)[number]['id'];

export const ALLOWED_REACTIONS = ['👏', '😂', '🕵️', '👑', '🎭', '🔥', '😱', '🙏'] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];

export type SupportedLanguage = 'en' | 'te' | 'hi';

export type ThemeId = 'parchi' | 'neon' | 'dark';

export type AchievementId = 'MASTER_DETECTIVE' | 'SLIPPERY_CHOR' | 'LUCKY_RAJA';
