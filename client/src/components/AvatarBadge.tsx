import { AvatarColor, AvatarId } from '@rrpc/shared';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  color: AvatarColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  crownTrophy?: boolean;
}

function AvatarPortrait({ id }: { id: AvatarId }) {
  switch (id) {
    case 'crown':
      // Maharaja with ornate turban, plume, and royal mustache
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="32" cy="36" r="16" fill="#f3c69f" />
          {/* Royal Turban / Pagdi */}
          <path d="M13 30c0-12 9-20 19-20s19 8 19 20c-6 3-32 3-38 0z" fill="#b91c1c" />
          <path d="M15 27c5-6 29-6 34 0" stroke="#fbbf24" strokeWidth="3" fill="none" />
          <circle cx="32" cy="18" r="4" fill="#fbbf24" stroke="#fff" strokeWidth="1.2" />
          <path d="M32 6c4 2 5 6 2 10" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          {/* Eyes & Mustache */}
          <circle cx="26" cy="34" r="2.2" fill="#1e1b18" />
          <circle cx="38" cy="34" r="2.2" fill="#1e1b18" />
          <path d="M20 42c4-3 8-2 12 0 4-2 8-3 12 0-3 3-8 2-12 0-4 2-9 3-12 0z" fill="#292524" />
          <path d="M29 45c2 1.5 4 1.5 6 0" stroke="#9a3412" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'tiger':
      // Sher-e-Darbar: stylized fierce royal Bengal tiger
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="17" cy="20" r="6" fill="#ea580c" />
          <circle cx="47" cy="20" r="6" fill="#ea580c" />
          <circle cx="17" cy="20" r="3" fill="#fed7aa" />
          <circle cx="47" cy="20" r="3" fill="#fed7aa" />
          <ellipse cx="32" cy="35" rx="19" ry="17" fill="#f97316" />
          <ellipse cx="32" cy="41" rx="12" ry="9" fill="#fff7ed" />
          {/* Stripes */}
          <path d="M25 19l3 6M32 17v7M39 19l-3 6M15 32l6 2M49 32l-6 2" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />
          {/* Eyes & Nose */}
          <circle cx="25" cy="33" r="2.8" fill="#fef08a" />
          <circle cx="39" cy="33" r="2.8" fill="#fef08a" />
          <circle cx="25" cy="33" r="1.4" fill="#1c1917" />
          <circle cx="39" cy="33" r="1.4" fill="#1c1917" />
          <polygon points="29,39 35,39 32,43" fill="#be123c" />
          <path d="M27 45c2.5 2 7.5 2 10 0" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'peacock':
      // Mayur: vibrant royal peacock crest + fanned feathers
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="18" cy="22" r="5" fill="#10b981" />
          <circle cx="32" cy="14" r="5" fill="#06b6d4" />
          <circle cx="46" cy="22" r="5" fill="#10b981" />
          <circle cx="18" cy="22" r="2.2" fill="#fbbf24" />
          <circle cx="32" cy="14" r="2.2" fill="#fbbf24" />
          <circle cx="46" cy="22" r="2.2" fill="#fbbf24" />
          <path d="M20 52c0-14 5-25 12-25s12 11 12 25z" fill="#0284c7" />
          <circle cx="32" cy="31" r="9" fill="#0369a1" />
          <circle cx="29" cy="30" r="1.8" fill="#fff" />
          <circle cx="35" cy="30" r="1.8" fill="#fff" />
          <circle cx="29" cy="30" r="0.9" fill="#0f172a" />
          <circle cx="35" cy="30" r="0.9" fill="#0f172a" />
          <polygon points="29,33 35,33 32,39" fill="#f59e0b" />
        </svg>
      );
    case 'lotus':
      // Maharani portrait with lotus crown, bindi & jhumkas
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <path d="M16 32c0-10 7-18 16-18s16 8 16 18v16H16z" fill="#1c1917" />
          <circle cx="32" cy="35" r="14" fill="#f5cba7" />
          {/* Lotus Crown */}
          <path d="M20 22l6-8 6 5 6-5 6 8z" fill="#fbbf24" stroke="#fef3c7" strokeWidth="1" />
          <circle cx="32" cy="29" r="1.8" fill="#dc2626" />
          {/* Jhumkas */}
          <circle cx="17" cy="40" r="3" fill="#fbbf24" />
          <circle cx="47" cy="40" r="3" fill="#fbbf24" />
          <circle cx="27" cy="34" r="2" fill="#1c1917" />
          <circle cx="37" cy="34" r="2" fill="#1c1917" />
          <path d="M28 42c2.5 2 5.5 2 8 0" stroke="#be123c" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'shield':
      // Master Detective / Daroga Police with peaked cap & sunglasses
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="32" cy="37" r="15" fill="#f1c29b" />
          {/* Police Cap */}
          <path d="M15 26l4-11h26l4 11z" fill="#1e3a8a" />
          <rect x="13" y="25" width="38" height="4.5" rx="2" fill="#0f172a" />
          <polygon points="32,16 33.8,20 38,20 34.5,22.5 35.8,26.5 32,24 28.2,26.5 29.5,22.5 26,20 30.2,20" fill="#fbbf24" />
          {/* Aviator Shades */}
          <rect x="20" y="32" width="10" height="7" rx="3" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="34" y="32" width="10" height="7" rx="3" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="30" y1="35" x2="34" y2="35" stroke="#94a3b8" strokeWidth="1.5" />
          <path d="M26 44c4 2 8 2 12 0" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'mask':
      // Chatur Chor: hooded shadow bandit with domino mask & smirk
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <path d="M13 52c0-18 6-36 19-36s19 18 19 36z" fill="#312e81" />
          <circle cx="32" cy="36" r="13" fill="#e6b89c" />
          <path d="M19 31h26v8c-4 2-8 1-13-2-5 3-9 4-13 2z" fill="#0f172a" />
          <circle cx="26" cy="34.5" r="2" fill="#fef08a" />
          <circle cx="38" cy="34.5" r="2" fill="#fef08a" />
          <path d="M27 43c3 2.5 7 2 10-1" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'scroll':
      // Wise Mantri with scholar pagdi, glasses & tilak
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="32" cy="37" r="14.5" fill="#eec09b" />
          <path d="M16 28c2-10 8-15 16-15s14 5 16 15z" fill="#0f766e" />
          <path d="M17 26c6-3 24-3 30 0" stroke="#fde047" strokeWidth="2.5" fill="none" />
          <line x1="32" y1="27" x2="32" y2="32" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26" cy="36" r="4.5" fill="none" stroke="#1e293b" strokeWidth="1.8" />
          <circle cx="38" cy="36" r="4.5" fill="none" stroke="#1e293b" strokeWidth="1.8" />
          <line x1="30.5" y1="36" x2="33.5" y2="36" stroke="#1e293b" strokeWidth="1.5" />
          <circle cx="26" cy="36" r="1.4" fill="#1e293b" />
          <circle cx="38" cy="36" r="1.4" fill="#1e293b" />
          <path d="M27 45c3 1.5 7 1.5 10 0" stroke="#7c2d12" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'diya':
    default:
      // Royal Senapati / Agni Warrior with plumed helm
      return (
        <svg viewBox="0 0 64 64" className="avatar-svg" aria-hidden="true">
          <circle cx="32" cy="37" r="14" fill="#eab68f" />
          <path d="M17 31c1-12 7-19 15-19s14 7 15 19l-4-2v-6H21v6z" fill="#b45309" />
          <path d="M32 7l4 8h-8z" fill="#ef4444" />
          <circle cx="27" cy="36" r="2.1" fill="#1c1917" />
          <circle cx="37" cy="36" r="2.1" fill="#1c1917" />
          <path d="M25 43c4.5 2 9.5 2 14 0" stroke="#292524" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
  }
}

export function AvatarBadge({ avatarId, color, size = 'md', crownTrophy = false }: AvatarBadgeProps) {
  return (
    <span
      className={`avatar-badge avatar-${size} ${crownTrophy ? 'has-trophy' : ''}`}
      style={{ '--avatar-bg': color } as React.CSSProperties}
      aria-hidden="true"
    >
      {crownTrophy && <span className="trophy-lift">🏆</span>}
      <AvatarPortrait id={avatarId} />
    </span>
  );
}
