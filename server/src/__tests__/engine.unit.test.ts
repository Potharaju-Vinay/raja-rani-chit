import { describe, expect, it } from 'vitest';
import { GAME_LIMITS, getRoleDeckForPlayerCount, ROLES_CONFIG } from '@rrpc/shared';
import {
  assignRoles,
  computeFinalStandings,
  cryptoShuffle,
  generateRoomCode,
  scoreRound,
} from '../game/engine';

describe('Game Engine Unit Tests', () => {
  it('provides accurate role decks for 5, 6, 7, and 8 players', () => {
    const deck5 = getRoleDeckForPlayerCount(5).map((r) => r.id);
    expect(deck5).toEqual(['RAJA', 'RANI', 'MANTRI', 'POLICE', 'CHOR']);

    const deck6 = getRoleDeckForPlayerCount(6).map((r) => r.id);
    expect(deck6).toEqual(['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'POLICE', 'CHOR']);

    const deck7 = getRoleDeckForPlayerCount(7).map((r) => r.id);
    expect(deck7).toEqual(['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'VAIDYA', 'POLICE', 'CHOR']);

    const deck8 = getRoleDeckForPlayerCount(8).map((r) => r.id);
    expect(deck8).toEqual(['RAJA', 'RANI', 'MANTRI', 'SENAPATI', 'VAIDYA', 'POLICE', 'SEVAK', 'CHOR']);

    expect(() => getRoleDeckForPlayerCount(4)).toThrow();
    expect(() => getRoleDeckForPlayerCount(9)).toThrow();
  });

  it('assigns unique roles to every player matching player count', () => {
    for (const count of [5, 6, 7, 8]) {
      const ids = Array.from({ length: count }, (_, i) => `p${i}`);
      const assigned = assignRoles(ids);
      expect(assigned.size).toBe(count);
      const roles = Array.from(assigned.values());
      expect(new Set(roles).size).toBe(count);
      expect(roles).toContain('RAJA');
      expect(roles).toContain('POLICE');
      expect(roles).toContain('CHOR');
    }
  });

  it('shuffles fairly with cryptoShuffle across 6,000 trials (chi-squared uniformity)', () => {
    const items = ['A', 'B', 'C', 'D', 'E', 'F'];
    const n = items.length;
    const trials = 6000;
    // matrix[itemIndex][posIndex]
    const counts = Array.from({ length: n }, () => Array(n).fill(0));

    for (let t = 0; t < trials; t++) {
      const shuffled = cryptoShuffle(items);
      shuffled.forEach((val, pos) => {
        const itemIdx = items.indexOf(val);
        counts[itemIdx][pos] += 1;
      });
    }

    const expected = trials / n; // 1000
    let maxDeviationRatio = 0;
    for (let i = 0; i < n; i++) {
      for (let pos = 0; pos < n; pos++) {
        const ratio = Math.abs(counts[i][pos] - expected) / expected;
        if (ratio > maxDeviationRatio) maxDeviationRatio = ratio;
      }
    }
    // With 1000 expected per cell, stddev is ~28.8 (< 3%), so 15% max deviation gives huge safety margin while catching bias
    expect(maxDeviationRatio).toBeLessThan(0.15);
  });

  it('scores correct Police guess: Police +500, Chor 0, others get role points', () => {
    const players = [
      { id: 'p1', name: 'A', avatarId: 'lion_cub' as const, avatarColor: '#d97706' as const, currentScore: 1000, roleId: 'RAJA' as const },
      { id: 'p2', name: 'B', avatarId: 'tiger_cub' as const, avatarColor: '#db2777' as const, currentScore: 500, roleId: 'RANI' as const },
      { id: 'p3', name: 'C', avatarId: 'peacock_royal' as const, avatarColor: '#2563eb' as const, currentScore: 0, roleId: 'MANTRI' as const },
      { id: 'p4', name: 'D', avatarId: 'arcade_guard' as const, avatarColor: '#059669' as const, currentScore: 200, roleId: 'SENAPATI' as const },
      { id: 'p5', name: 'E', avatarId: 'monkey_detective' as const, avatarColor: '#7c3aed' as const, currentScore: 100, roleId: 'POLICE' as const },
      { id: 'p6', name: 'F', avatarId: 'fantasy_ninja' as const, avatarColor: '#dc2626' as const, currentScore: 300, roleId: 'CHOR' as const },
    ];

    const res = scoreRound(players, 'p6', false);
    expect(res.policeCorrect).toBe(true);
    expect(res.roundDeltas.get('p1')).toBe(ROLES_CONFIG.RAJA.points);
    expect(res.roundDeltas.get('p2')).toBe(ROLES_CONFIG.RANI.points);
    expect(res.roundDeltas.get('p3')).toBe(ROLES_CONFIG.MANTRI.points);
    expect(res.roundDeltas.get('p4')).toBe(ROLES_CONFIG.SENAPATI.points);
    expect(res.roundDeltas.get('p5')).toBe(500);
    expect(res.roundDeltas.get('p6')).toBe(0);
    expect(res.updatedScores.get('p5')).toBe(600);
    expect(res.updatedScores.get('p6')).toBe(300);
    expect(res.mvpPlayerId).toBe('p5');
    expect(res.mvpReason).toBe('CLUTCH_CATCH');
  });

  it('scores wrong Police guess and timeout identically: Police 0, Chor +500', () => {
    const players = [
      { id: 'p1', name: 'A', avatarId: 'lion_cub' as const, avatarColor: '#d97706' as const, currentScore: 0, roleId: 'RAJA' as const },
      { id: 'p2', name: 'B', avatarId: 'tiger_cub' as const, avatarColor: '#db2777' as const, currentScore: 0, roleId: 'RANI' as const },
      { id: 'p3', name: 'C', avatarId: 'peacock_royal' as const, avatarColor: '#2563eb' as const, currentScore: 0, roleId: 'MANTRI' as const },
      { id: 'p4', name: 'D', avatarId: 'monkey_detective' as const, avatarColor: '#7c3aed' as const, currentScore: 0, roleId: 'POLICE' as const },
      { id: 'p5', name: 'E', avatarId: 'fantasy_ninja' as const, avatarColor: '#dc2626' as const, currentScore: 0, roleId: 'CHOR' as const },
    ];

    const wrongRes = scoreRound(players, 'p2', false);
    expect(wrongRes.policeCorrect).toBe(false);
    expect(wrongRes.roundDeltas.get('p4')).toBe(0);
    expect(wrongRes.roundDeltas.get('p5')).toBe(500);
    expect(wrongRes.mvpPlayerId).toBe('p5');
    expect(wrongRes.mvpReason).toBe('GREAT_ESCAPE');

    const timeoutRes = scoreRound(players, null, true);
    expect(timeoutRes.policeCorrect).toBe(false);
    expect(timeoutRes.roundDeltas.get('p4')).toBe(0);
    expect(timeoutRes.roundDeltas.get('p5')).toBe(500);
  });

  it('handles ties fairly with competition ranking (1, 1, 3) and awards achievements', () => {
    const { podium, standings } = computeFinalStandings([
      { id: 'p1', name: 'Asha', avatarId: 'lion_cub', avatarColor: '#d97706', score: 4000, isBot: false, policeCatches: 2, fastCatches: 0, chorEscapes: 0, rajaCount: 2 },
      { id: 'p2', name: 'Bala', avatarId: 'tiger_cub', avatarColor: '#db2777', score: 4000, isBot: false, policeCatches: 0, fastCatches: 1, chorEscapes: 1, rajaCount: 1 },
      { id: 'p3', name: 'Chitra', avatarId: 'peacock_royal', avatarColor: '#2563eb', score: 2500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p4', name: 'Deepak', avatarId: 'friend_beard', avatarColor: '#059669', score: 1500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
    ]);

    expect(standings.map((s) => s.rank)).toEqual([1, 1, 3, 4]);
    expect(podium).toHaveLength(3);
    expect(podium.map((p) => p.rank)).toEqual([1, 1, 3]);

    const asha = standings.find((s) => s.playerId === 'p1')!;
    expect(asha.achievements).toContain('MASTER_DETECTIVE');
    expect(asha.achievements).toContain('LUCKY_RAJA');

    const bala = standings.find((s) => s.playerId === 'p2')!;
    expect(bala.achievements).toContain('MASTER_DETECTIVE');
    expect(bala.achievements).toContain('SLIPPERY_CHOR');
  });

  it('computes podium cleanly for 1, 2, 3, and 6+ players and configures 30s Police timer', () => {
    expect(GAME_LIMITS.POLICE_GUESS_SECONDS).toBe(30);

    const one = computeFinalStandings([
      { id: 'p1', name: 'Solo', avatarId: 'lion_cub', avatarColor: '#d97706', score: 2000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 1 },
    ]);
    expect(one.podium.map((p) => p.rank)).toEqual([1]);

    const two = computeFinalStandings([
      { id: 'p1', name: 'One', avatarId: 'lion_cub', avatarColor: '#d97706', score: 2500, isBot: false, policeCatches: 1, fastCatches: 0, chorEscapes: 0, rajaCount: 1 },
      { id: 'p2', name: 'Two', avatarId: 'tiger_cub', avatarColor: '#db2777', score: 1500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
    ]);
    expect(two.podium.map((p) => p.rank)).toEqual([1, 2]);

    const three = computeFinalStandings([
      { id: 'p1', name: 'One', avatarId: 'lion_cub', avatarColor: '#d97706', score: 3000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 1 },
      { id: 'p2', name: 'Two', avatarId: 'tiger_cub', avatarColor: '#db2777', score: 2000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p3', name: 'Three', avatarId: 'peacock_royal', avatarColor: '#2563eb', score: 1000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
    ]);
    expect(three.podium.map((p) => p.rank)).toEqual([1, 2, 3]);

    const sixWithTie = computeFinalStandings([
      { id: 'p1', name: 'A', avatarId: 'lion_cub', avatarColor: '#d97706', score: 5000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p2', name: 'B', avatarId: 'tiger_cub', avatarColor: '#db2777', score: 3500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p3', name: 'C', avatarId: 'peacock_royal', avatarColor: '#2563eb', score: 3500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p4', name: 'D', avatarId: 'friend_braids', avatarColor: '#059669', score: 2000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p5', name: 'E', avatarId: 'monkey_detective', avatarColor: '#7c3aed', score: 1000, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
      { id: 'p6', name: 'F', avatarId: 'fantasy_ninja', avatarColor: '#dc2626', score: 500, isBot: false, policeCatches: 0, fastCatches: 0, chorEscapes: 0, rajaCount: 0 },
    ]);
    expect(sixWithTie.standings.map((s) => s.rank)).toEqual([1, 2, 2, 4, 5, 6]);
    expect(sixWithTie.podium.map((p) => p.rank)).toEqual([1, 2, 2]);
  });

  it('generates unique 6-char room codes from unambiguous alphabet', () => {
    const existing = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode(existing);
      expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
      expect(existing.has(code)).toBe(false);
      existing.add(code);
    }
  });
});
