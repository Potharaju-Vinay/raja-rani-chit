import { useState } from 'react';
import { PrivateChit, ROLES_CONFIG } from '@rrpc/shared';
import { ALL_ROLE_TRANSLATIONS, TranslationPack } from '../i18n/translations';

interface ParchiChitProps {
  chit: PrivateChit | null;
  revealed: boolean;
  compact?: boolean;
  onToggleReveal: () => void;
  t: TranslationPack;
}

export function ParchiChit({
  chit,
  revealed,
  compact = false,
  onToggleReveal,
  t,
}: ParchiChitProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  if (!chit) return null;

  const roleDef = ROLES_CONFIG[chit.roleId];
  const roleSlug = chit.roleId.toLowerCase();
  const enName = ALL_ROLE_TRANSLATIONS.en[chit.roleId];
  const teName = ALL_ROLE_TRANSLATIONS.te[chit.roleId];
  const hiName = ALL_ROLE_TRANSLATIONS.hi[chit.roleId];

  return (
    <section className={`parchi-dock ${compact ? 'is-compact' : ''}`} aria-label={t.yourParchi}>
      <div className="parchi-header">
        <span className="parchi-kicker">{t.yourParchi}</span>
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={onToggleReveal}
          data-testid="toggle-chit-btn"
        >
          {revealed ? t.hideChit : t.showChit}
        </button>
      </div>

      <button
        type="button"
        className={`parchi-card ${revealed ? 'is-revealed' : 'is-folded'}`}
        onClick={onToggleReveal}
        data-testid="parchi-card"
        style={{ '--role-accent': roleDef.accentColor } as React.CSSProperties}
      >
        <div className="parchi-inner">
          <div className="parchi-face parchi-front">
            <img
              src="/assets/brand/logo-emblem-256.webp"
              alt=""
              className="parchi-seal-img"
              width={40}
              height={40}
              aria-hidden="true"
            />
            <span className="parchi-prompt">{t.tapToReveal}</span>
          </div>

          <div className="parchi-face parchi-back role-card-frame">
            <div className="card-shine-overlay" aria-hidden="true" />
            <div className={`role-portrait-box ${!imgLoaded ? 'is-skeleton' : ''}`}>
              <img
                src={`/assets/roles/${roleSlug}-256.webp`}
                srcSet={`/assets/roles/${roleSlug}-256.webp 256w, /assets/roles/${roleSlug}-512.webp 512w`}
                sizes="96px"
                alt={t.roles[chit.roleId]}
                className={`role-portrait-img ${revealed ? 'is-zoomed' : ''}`}
                loading="lazy"
                decoding="async"
                onLoad={() => setImgLoaded(true)}
                data-testid="my-role-portrait"
              />
            </div>
            <div className="role-card-meta">
              <strong className="parchi-role-name" data-testid="my-role-name">
                {t.roles[chit.roleId]}
              </strong>
              <span className="trilingual-sub">
                {enName} • {teName} • {hiName}
              </span>
              <span className="parchi-role-pts">
                {roleDef.points} {t.pointsSuffix}
              </span>
            </div>
          </div>
        </div>
      </button>
    </section>
  );
}
