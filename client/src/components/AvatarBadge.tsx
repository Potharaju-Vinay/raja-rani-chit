import { AvatarColor, AvatarId } from '@rrpc/shared';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  color: AvatarColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  crownTrophy?: boolean;
}

const AVATAR_GLYPH: Record<AvatarId, string> = {
  crown: '👑',
  tiger: '🐯',
  peacock: '🦚',
  lotus: '🪷',
  shield: '🛡️',
  mask: '🎭',
  scroll: '📜',
  diya: '🪔',
};

export function AvatarBadge({ avatarId, color, size = 'md', crownTrophy = false }: AvatarBadgeProps) {
  return (
    <span
      className={`avatar-badge avatar-${size} ${crownTrophy ? 'has-trophy' : ''}`}
      style={{ '--avatar-bg': color } as React.CSSProperties}
      aria-hidden="true"
    >
      {crownTrophy && <span className="trophy-lift">🏆</span>}
      <span className="avatar-glyph">{AVATAR_GLYPH[avatarId] ?? '👑'}</span>
    </span>
  );
}
