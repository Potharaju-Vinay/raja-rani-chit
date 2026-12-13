import { PrivateChit, ROLES_CONFIG } from '@rrpc/shared';
import { TranslationPack } from '../i18n/translations';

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
  if (!chit) return null;
  const roleDef = ROLES_CONFIG[chit.roleId];
  const roleLabel = t.roles[chit.roleId];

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
            <div className="wax-seal" aria-hidden="true">
              🔱
            </div>
            <span className="parchi-prompt">{t.tapToReveal}</span>
          </div>

          <div className="parchi-face parchi-back">
            <span className="parchi-role-emoji" aria-hidden="true">
              {roleDef.emoji}
            </span>
            <strong className="parchi-role-name" data-testid="my-role-name">
              {roleLabel}
            </strong>
            <span className="parchi-role-pts">
              {roleDef.points} {t.pointsSuffix}
            </span>
          </div>
        </div>
      </button>
    </section>
  );
}
