import crypto from 'node:crypto';
import {
  AchievementId,
  AvatarColor,
  AvatarId,
  GAME_LIMITS,
  getRoleDeckForPlayerCount,
  PodiumEntry,
  ROOM_CODE_ALPHABET,
  ROLES_CONFIG,
  RoleId,
  RoundRevealItem,
} from '@rrpc/shared';

/**
 * Cryptographically secure Fisher-Yates shuffle using node:crypto.randomInt.
 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

/**
 * Generates an unambiguous 6-character room code using CSPRNG.
 */
export function generateRoomCode(existingCodes: ReadonlySet<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < GAME_LIMITS.ROOM_CODE_LENGTH; i++) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  throw new Error('Unable to allocate unique room code');
}

export function generateOpaqueId(bytes = 12): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * Assigns roles to player IDs using cryptographically secure shuffle.
 */
export function assignRoles(playerIds: readonly string[]): Map<string, RoleId> {
  const deck = getRoleDeckForPlayerCount(playerIds.length);
  const shuffledRoles = cryptoShuffle(deck.map((r) => r.id));
  const assignments = new Map<string, RoleId>();
  playerIds.forEach((playerId, index) => {
    assignments.set(playerId, shuffledRoles[index]);
  });
  return assignments;
}

export interface PlayerScoreInput {
  id: string;
  name: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  currentScore: number;
  roleId: RoleId;
}

export interface RoundScoringOutput {
  policePlayerId: string;
  chorPlayerId: string;
  policeCorrect: boolean;
  roundDeltas: Map<string, number>;
  updatedScores: Map<string, number>;
  reveals: RoundRevealItem[];
  mvpPlayerId: string;
  mvpReason: 'CLUTCH_CATCH' | 'GREAT_ESCAPE';
}

/**
 * Evaluates a round strictly per Raja Rani Police Chor rules:
 * - Correct guess: Police gets 500, Chor gets 0, others get role points.
 * - Wrong guess or timeout: Police gets 0, Chor gets 500, others get role points.
 */
export function scoreRound(
  players: readonly PlayerScoreInput[],
  guessedPlayerId: string | null,
  timedOut: boolean
): RoundScoringOutput {
  const police = players.find((p) => p.roleId === 'POLICE');
  const chor = players.find((p) => p.roleId === 'CHOR');
  if (!police || !chor) {
    throw new Error('Invalid round state: missing POLICE or CHOR role');
  }

  const policeCorrect = !timedOut && guessedPlayerId === chor.id;
  const policeAward = ROLES_CONFIG.POLICE.points; // 500 by default

  const roundDeltas = new Map<string, number>();
  const updatedScores = new Map<string, number>();

  for (const player of players) {
    let delta: number;
    if (player.roleId === 'POLICE') {
      delta = policeCorrect ? policeAward : 0;
    } else if (player.roleId === 'CHOR') {
      delta = policeCorrect ? 0 : policeAward;
    } else {
      delta = ROLES_CONFIG[player.roleId].points;
    }
    roundDeltas.set(player.id, delta);
    updatedScores.set(player.id, player.currentScore + delta);
  }

  const reveals: RoundRevealItem[] = players
    .map((p) => ({
      playerId: p.id,
      playerName: p.name,
      avatarId: p.avatarId,
      avatarColor: p.avatarColor,
      roleId: p.roleId,
      roundPoints: roundDeltas.get(p.id) ?? 0,
      totalScore: updatedScores.get(p.id) ?? p.currentScore,
    }))
    .sort((a, b) => b.totalScore - a.totalScore || b.roundPoints - a.roundPoints);

  return {
    policePlayerId: police.id,
    chorPlayerId: chor.id,
    policeCorrect,
    roundDeltas,
    updatedScores,
    reveals,
    mvpPlayerId: policeCorrect ? police.id : chor.id,
    mvpReason: policeCorrect ? 'CLUTCH_CATCH' : 'GREAT_ESCAPE',
  };
}

export interface PlayerStatsSnapshot {
  id: string;
  name: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  score: number;
  isBot: boolean;
  policeCatches: number;
  fastCatches: number;
  chorEscapes: number;
  rajaCount: number;
}

/**
 * Computes competition ranking (1, 2, 2, 4) so ties share identical rank,
 * awards achievements, and returns top-3 podium plus full standings.
 */
export function computeFinalStandings(players: readonly PlayerStatsSnapshot[]): {
  podium: PodiumEntry[];
  standings: PodiumEntry[];
} {
  const sorted = [...players].sort(
    (a, b) =>
      b.score - a.score ||
      b.policeCatches - a.policeCatches ||
      b.chorEscapes - a.chorEscapes ||
      a.name.localeCompare(b.name)
  );

  const standings: PodiumEntry[] = [];
  let previousScore: number | null = null;
  let currentRank = 0;

  sorted.forEach((player, index) => {
    if (previousScore === null || player.score < previousScore) {
      currentRank = index + 1;
      previousScore = player.score;
    }

    const achievements: AchievementId[] = [];
    if (player.policeCatches >= 2 || player.fastCatches >= 1) {
      achievements.push('MASTER_DETECTIVE');
    }
    if (player.chorEscapes >= 1) {
      achievements.push('SLIPPERY_CHOR');
    }
    if (player.rajaCount >= 2) {
      achievements.push('LUCKY_RAJA');
    }

    standings.push({
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      avatarColor: player.avatarColor,
      score: player.score,
      rank: currentRank,
      isBot: player.isBot,
      achievements,
    });
  });

  const podium = standings.filter((entry) => entry.rank <= 3);
  return { podium, standings };
}
