export type RoleId =
  | 'RAJA'
  | 'RANI'
  | 'MANTRI'
  | 'SENAPATI'
  | 'VAIDYA'
  | 'POLICE'
  | 'SEVAK'
  | 'CHOR';

export interface RoleDefinition {
  id: RoleId;
  defaultName: string;
  points: number;
  isPublicInitially: boolean;
  revealOrder?: 1 | 2; // 1 = Raja, 2 = Police
  emoji: string;
  accentColor: string;
}

/**
 * Single configuration file for all role names, points, and player-count decks.
 * Adjust names, point values, or compositions here and rebuild `shared`.
 */
export const ROLES_CONFIG: Record<RoleId, RoleDefinition> = {
  RAJA: {
    id: 'RAJA',
    defaultName: 'Raja',
    points: 2000,
    isPublicInitially: true,
    revealOrder: 1,
    emoji: '👑',
    accentColor: '#b45309',
  },
  RANI: {
    id: 'RANI',
    defaultName: 'Rani',
    points: 1500,
    isPublicInitially: false,
    emoji: '👸',
    accentColor: '#9d174d',
  },
  MANTRI: {
    id: 'MANTRI',
    defaultName: 'Mantri',
    points: 1000,
    isPublicInitially: false,
    emoji: '📜',
    accentColor: '#1d4ed8',
  },
  SENAPATI: {
    id: 'SENAPATI',
    defaultName: 'Senapati',
    points: 750,
    isPublicInitially: false,
    emoji: '⚔️',
    accentColor: '#7c2d12',
  },
  VAIDYA: {
    id: 'VAIDYA',
    defaultName: 'Vaidya',
    points: 600,
    isPublicInitially: false,
    emoji: '🌿',
    accentColor: '#15803d',
  },
  POLICE: {
    id: 'POLICE',
    defaultName: 'Police',
    points: 500,
    isPublicInitially: true,
    revealOrder: 2,
    emoji: '🛡️',
    accentColor: '#1e3a8a',
  },
  SEVAK: {
    id: 'SEVAK',
    defaultName: 'Sevak',
    points: 250,
    isPublicInitially: false,
    emoji: '🪔',
    accentColor: '#92400e',
  },
  CHOR: {
    id: 'CHOR',
    defaultName: 'Chor',
    points: 0,
    isPublicInitially: false,
    emoji: '🎭',
    accentColor: '#4c1d95',
  },
};

export const ROLE_DECK_BY_PLAYER_COUNT: Record<5 | 6 | 7 | 8, RoleId[]> = {
  5: ['RAJA', 'RANI', 'MANTRI', 'POLICE', 'CHOR'],
  6: ['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'POLICE', 'CHOR'],
  7: ['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'VAIDYA', 'POLICE', 'CHOR'],
  8: ['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'VAIDYA', 'POLICE', 'SEVAK', 'CHOR'],
};

export function getRoleDeckForPlayerCount(playerCount: number): RoleDefinition[] {
  if (playerCount < 5 || playerCount > 8) {
    throw new Error(`Unsupported player count: ${playerCount}. Must be between 5 and 8.`);
  }
  const deckIds = ROLE_DECK_BY_PLAYER_COUNT[playerCount as 5 | 6 | 7 | 8];
  return deckIds.map((id) => ROLES_CONFIG[id]);
}
