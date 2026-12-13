import { useState } from 'react';
import { AvatarColor, AvatarId } from '@rrpc/shared';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  color: AvatarColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  crownTrophy?: boolean;
  alt?: string;
}

export function AvatarBadge({
  avatarId,
  color,
  size = 'md',
  crownTrophy = false,
  alt = '',
}: AvatarBadgeProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={`avatar-badge avatar-${size} ${crownTrophy ? 'has-trophy' : ''} ${
        !loaded ? 'is-skeleton' : ''
      }`}
      style={{ '--avatar-bg': color } as React.CSSProperties}
      aria-hidden={alt ? undefined : true}
    >
      {crownTrophy && <span className="trophy-lift">🏆</span>}
      <img
        src={`/assets/avatars/${avatarId}-128.webp`}
        srcSet={`/assets/avatars/${avatarId}-128.webp 128w, /assets/avatars/${avatarId}-256.webp 256w`}
        sizes={size === 'xl' ? '72px' : size === 'lg' ? '58px' : '42px'}
        alt={alt}
        className="avatar-img"
        loading={size === 'sm' ? 'lazy' : 'eager'}
        decoding="async"
        onLoad={() => setLoaded(true)}
      />
    </span>
  );
}
