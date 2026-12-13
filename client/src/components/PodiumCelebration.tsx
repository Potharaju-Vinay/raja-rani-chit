import { useEffect, useMemo, useRef, useState } from 'react';
import { GameOverPayload, PodiumEntry } from '@rrpc/shared';
import { TranslationPack } from '../i18n/translations';
import { AvatarBadge } from './AvatarBadge';

interface PodiumCelebrationProps {
  gameOver: GameOverPayload;
  isHost: boolean;
  reduceMotion: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
  t: TranslationPack;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind: 'confetti' | 'spark';
}

const CELEBRATION_COLORS = ['#f59e0b', '#dc2626', '#10b981', '#2563eb', '#ec4899', '#fde047'];

export default function PodiumCelebration({
  gameOver,
  isHost,
  reduceMotion,
  onPlayAgain,
  onLeave,
  t,
}: PodiumCelebrationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  // Staged reveal: 0=drumroll, 1=3rd rises, 2=2nd rises, 3=1st spotlight+confetti
  const [revealStage, setRevealStage] = useState<number>(reduceMotion ? 3 : 0);

  useEffect(() => {
    if (reduceMotion) {
      setRevealStage(3);
      return;
    }
    setRevealStage(0);
    const t1 = window.setTimeout(() => setRevealStage(1), 120);
    const t2 = window.setTimeout(() => setRevealStage(2), 520);
    const t3 = window.setTimeout(() => setRevealStage(3), 950);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [gameOver.roomCode, reduceMotion]);

  // Confetti + Fireworks canvas after 1st place spotlight (stage 3)
  useEffect(() => {
    if (reduceMotion || revealStage < 3) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const spawnBurst = (cx: number, cy: number, count: number, kind: 'confetti' | 'spark') => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = kind === 'spark' ? 2 + Math.random() * 6 : 1.5 + Math.random() * 4.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'confetti' ? 3 : 1),
          color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
          size: kind === 'spark' ? 3 : 6 + Math.random() * 4,
          life: 0,
          maxLife: 80 + Math.random() * 55,
          kind,
        });
      }
    };

    spawnBurst(canvas.width * 0.25, canvas.height * 0.28, 50, 'spark');
    spawnBurst(canvas.width * 0.75, canvas.height * 0.24, 50, 'spark');
    spawnBurst(canvas.width * 0.5, canvas.height * 0.2, 70, 'confetti');

    const burstTimer = window.setInterval(() => {
      spawnBurst(
        canvas.width * (0.2 + Math.random() * 0.6),
        canvas.height * (0.15 + Math.random() * 0.25),
        36,
        Math.random() > 0.4 ? 'spark' : 'confetti'
      );
    }, 1500);

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.kind === 'confetti' ? 0.08 : 0.05;
        p.x += p.vx;
        p.y += p.vy;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'confetti') {
          ctx.fillRect(p.x, p.y, p.size, p.size * 0.55);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(burstTimer);
      window.removeEventListener('resize', resize);
    };
  }, [reduceMotion, revealStage]);

  // Arrange 3-stage visual podium slots: Left (2nd), Center (1st), Right (3rd)
  const stageSlots = useMemo(() => {
    const topThree = gameOver.standings.slice(0, 3);
    const first = topThree[0] ?? null;
    const second = topThree[1] ?? null;
    const third = topThree[2] ?? null;
    // Order visually: [second, first, third] for classic 3-stage podium
    return [
      { entry: second, visualSlot: 2 as const, minStage: 2 },
      { entry: first, visualSlot: 1 as const, minStage: 3 },
      { entry: third, visualSlot: 3 as const, minStage: 1 },
    ].filter((slot): slot is { entry: PodiumEntry; visualSlot: 1 | 2 | 3; minStage: number } =>
      Boolean(slot.entry)
    );
  }, [gameOver.standings]);

  const remainingStandings = useMemo(() => gameOver.standings.slice(3), [gameOver.standings]);

  const rankMedal = (rank: number) => {
    if (rank === 1) return '🏆';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const handleDownloadCard = () => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 900;
    offscreen.height = 560;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 900, 560);
    grad.addColorStop(0, '#4f1221');
    grad.addColorStop(1, '#2b0912');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 560);

    ctx.fillStyle = '#f8ecd4';
    ctx.fillRect(36, 36, 828, 488);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(46, 46, 808, 468);

    ctx.fillStyle = '#6b1d2f';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Raja Rani Police Chor', 450, 105);

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Room ${gameOver.roomCode} • ${gameOver.totalRounds} Rounds`, 450, 138);

    ctx.textAlign = 'left';
    gameOver.standings.slice(0, 8).forEach((entry, idx) => {
      const y = 195 + idx * 38;
      ctx.fillStyle = entry.rank <= 3 ? '#7c2d12' : '#4b3621';
      ctx.font = entry.rank === 1 ? 'bold 24px sans-serif' : '20px sans-serif';
      const medal =
        entry.rank === 1 ? '1st' : entry.rank === 2 ? '2nd' : entry.rank === 3 ? '3rd' : `#${entry.rank}`;
      ctx.fillText(`${medal}  ${entry.playerName}`, 95, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${entry.score.toLocaleString()} pts`, 805, y);
      ctx.textAlign = 'left';
    });

    const link = document.createElement('a');
    link.download = `raja-rani-police-chor-${gameOver.roomCode}.png`;
    link.href = offscreen.toDataURL('image/png');
    link.click();
  };

  const handleCopySummary = async () => {
    const lines = [
      `👑 Raja Rani Police Chor (${gameOver.roomCode})`,
      ...gameOver.standings.map(
        (s) => `${rankMedal(s.rank)} ${s.playerName}: ${s.score} ${t.pointsSuffix}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="podium-wrapper" data-testid="game-over-podium">
      {!reduceMotion && revealStage >= 3 && (
        <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />
      )}

      <div className="royal-panel podium-panel">
        <div className="podium-header">
          <span className="podium-crown" aria-hidden="true">
            👑
          </span>
          <h2>{t.finalPodiumTitle}</h2>
          <p className="muted-text">
            {gameOver.roomCode} • {gameOver.totalRounds} {t.roundsCount}
          </p>
        </div>

        {/* Classic 3-stage podium: 2nd left, 1st tallest center, 3rd right */}
        <div className="podium-stage-grid" data-testid="podium-3-stage">
          {stageSlots.map(({ entry, visualSlot, minStage }) => {
            const visible = revealStage >= minStage;
            const isChampion = entry.rank === 1;
            const stageRankClass = `stage-rank-${entry.rank <= 3 ? entry.rank : visualSlot}`;
            return (
              <div
                key={entry.playerId}
                className={[
                  'podium-column',
                  `slot-${visualSlot}`,
                  stageRankClass,
                  visible ? 'is-risen' : 'is-hidden',
                  isChampion && visible ? 'has-spotlight' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="podium-avatar-wrap">
                  <AvatarBadge
                    avatarId={entry.avatarId}
                    color={entry.avatarColor}
                    size={isChampion ? 'xl' : 'lg'}
                    crownTrophy={isChampion}
                  />
                </div>
                <div className="podium-name">{entry.playerName}</div>
                <div className="podium-score">
                  {entry.score.toLocaleString()} {t.pointsSuffix}
                </div>
                {entry.achievements.length > 0 && (
                  <div className="achievement-pills">
                    {entry.achievements.map((ach) => (
                      <span key={ach} className="achievement-pill" title={t.achievements[ach].desc}>
                        ✨ {t.achievements[ach].title}
                      </span>
                    ))}
                  </div>
                )}
                <div className="podium-pedestal">
                  <span className="pedestal-medal">{rankMedal(entry.rank)}</span>
                  <span className="pedestal-rank-label">#{entry.rank}</span>
                </div>
              </div>
            );
          })}
        </div>

        {remainingStandings.length > 0 && (
          <div className="standings-table">
            <h3>{t.leaderboard}</h3>
            {remainingStandings.map((entry) => (
              <div key={entry.playerId} className="standing-row">
                <span className="standing-rank">{rankMedal(entry.rank)}</span>
                <span className="standing-name">
                  <AvatarBadge avatarId={entry.avatarId} color={entry.avatarColor} size="sm" />{' '}
                  {entry.playerName}
                  {entry.achievements.map((ach) => (
                    <span key={ach} className="mini-ach" title={t.achievements[ach].desc}>
                      {ach === 'MASTER_DETECTIVE' ? ' 🕵️' : ach === 'SLIPPERY_CHOR' ? ' 🎭' : ' 👑'}
                    </span>
                  ))}
                </span>
                <span className="standing-pts">
                  {entry.score.toLocaleString()} {t.pointsSuffix}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="podium-actions">
          {isHost ? (
            <button
              type="button"
              className="btn btn-primary btn-lg btn-arcade"
              onClick={onPlayAgain}
              data-testid="play-again-btn"
            >
              🔄 {t.playAgainSameRoom}
            </button>
          ) : (
            <span className="muted-text">{t.waitingHostPlayAgain}</span>
          )}
          <button type="button" className="btn btn-secondary" onClick={handleDownloadCard}>
            🖼️ {t.downloadCard}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleCopySummary}>
            📋 {copiedSummary ? t.copied : t.copySummary}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onLeave}
            data-testid="podium-leave-btn"
          >
            {t.leaveRoom}
          </button>
        </div>
      </div>
    </div>
  );
}
