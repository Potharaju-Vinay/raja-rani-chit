import { AchievementId, AllowedReaction, AvatarColor, AvatarId, PresetChatId } from './constants';
import { RoleId } from './roles.config';

export type GamePhase =
  | 'LOBBY'
  | 'SHUFFLING'
  | 'REVEAL_RAJA'
  | 'REVEAL_POLICE'
  | 'POLICE_GUESS'
  | 'SUSPENSE'
  | 'ROUND_RESULT'
  | 'GAME_OVER';

export interface PublicPlayer {
  id: string;
  name: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  score: number;
  // Only populated when publicly revealed (Raja/Police in round, or all players at ROUND_RESULT)
  revealedRole?: RoleId;
  lastRoundDelta?: number;
}

export interface PrivateChit {
  roundNumber: number;
  roleId: RoleId;
  points: number;
}

export interface RoundRevealItem {
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  roleId: RoleId;
  roundPoints: number;
  totalScore: number;
}

export interface RoundResultPayload {
  roundNumber: number;
  totalRounds: number;
  policePlayerId: string;
  chorPlayerId: string;
  guessedPlayerId: string | null;
  policeCorrect: boolean;
  timedOut: boolean;
  mvpPlayerId: string;
  mvpReason: 'CLUTCH_CATCH' | 'GREAT_ESCAPE';
  reveals: RoundRevealItem[];
}

export interface PodiumEntry {
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  score: number;
  rank: number; // 1-based competition ranking (1, 2, 2, 4)
  isBot: boolean;
  achievements: AchievementId[];
}

export interface GameOverPayload {
  roomCode: string;
  totalRounds: number;
  podium: PodiumEntry[];
  standings: PodiumEntry[];
}

export interface PublicRoomState {
  roomCode: string;
  phase: GamePhase;
  maxPlayers: number;
  totalRounds: number;
  currentRound: number;
  practiceMode: boolean;
  typedChatEnabled: boolean;
  hostPlayerId: string;
  rajaPlayerId: string | null;
  policePlayerId: string | null;
  policeGuessTargetId: string | null;
  phaseEndsAt: number | null; // epoch ms
  guessDurationSeconds: number;
  players: PublicPlayer[];
  lastRoundResult: RoundResultPayload | null;
  gameOver: GameOverPayload | null;
}

export interface JoinSuccessPayload {
  roomCode: string;
  playerId: string;
  playerToken: string;
  roomState: PublicRoomState;
  privateChit: PrivateChit | null;
}

export interface ChatBroadcastPayload {
  id: string;
  kind: 'preset' | 'typed';
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  avatarColor: AvatarColor;
  phraseId?: PresetChatId;
  text?: string;
  timestamp: number;
}

export interface ReactionBroadcastPayload {
  id: string;
  playerId: string;
  playerName: string;
  emoji: AllowedReaction;
  timestamp: number;
}

export interface ErrorPayload {
  code: string;
  message: string;
}
