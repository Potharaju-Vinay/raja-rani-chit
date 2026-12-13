import { useState } from 'react';
import { PublicPlayer } from '@rrpc/shared';
import { ALL_ROLE_TRANSLATIONS, TranslationPack } from '../i18n/translations';
import { AvatarBadge } from './AvatarBadge';

interface ChorSpotlightCardProps {
  chorPlayer: PublicPlayer;
  policeCorrect: boolean;
  t: TranslationPack;
}

export function ChorSpotlightCard({ chorPlayer, policeCorrect, t }: ChorSpotlightCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);

  return (
    <div
      className={`chor-spotlight-card ${policeCorrect ? 'is-caught' : 'is-escaped'}`}
      data-testid="chor-spotlight-card"
    >
      <div className={`chor-portrait-wrap ${!imgLoaded ? 'is-skeleton' : ''}`}>
        <img
          src="/assets/roles/chor-256.webp"
          srcSet="/assets/roles/chor-256.webp 256w, /assets/roles/chor-512.webp 512w"
          sizes="112px"
          alt={t.roles.CHOR}
          className="chor-spotlight-img"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          data-testid="chor-card-portrait"
        />
        <span className={`verdict-stamp ${policeCorrect ? 'stamp-caught' : 'stamp-escaped'}`}>
          {policeCorrect ? t.caughtStamp : t.escapedStamp}
        </span>
      </div>
      <div className="chor-spotlight-info">
        <span className="chor-role-title">
          {t.roles.CHOR} ({ALL_ROLE_TRANSLATIONS.en.CHOR} • {ALL_ROLE_TRANSLATIONS.te.CHOR} •{' '}
          {ALL_ROLE_TRANSLATIONS.hi.CHOR})
        </span>
        <div className="chor-player-row">
          <AvatarBadge
            avatarId={chorPlayer.avatarId}
            color={chorPlayer.avatarColor}
            size="sm"
          />
          <strong data-testid="chor-player-name">{chorPlayer.name}</strong>
        </div>
      </div>
    </div>
  );
}
