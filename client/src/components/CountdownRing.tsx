interface CountdownRingProps {
  secondsLeft: number;
  totalSeconds: number;
}

export function CountdownRing({ secondsLeft, totalSeconds }: CountdownRingProps) {
  const safeTotal = Math.max(1, totalSeconds);
  const progress = Math.max(0, Math.min(1, secondsLeft / safeTotal));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  const urgency =
    secondsLeft <= 10 ? 'urgent' : secondsLeft <= Math.ceil(safeTotal * 0.5) ? 'warn' : 'calm';

  return (
    <div
      className={`countdown-ring urgency-${urgency}`}
      data-testid="guess-countdown"
      role="timer"
      aria-label={`${secondsLeft} seconds remaining`}
    >
      <svg viewBox="0 0 76 76" className="countdown-svg" aria-hidden="true">
        <circle cx="38" cy="38" r={radius} className="ring-track" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          className="ring-progress"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="countdown-text">{secondsLeft}s</span>
    </div>
  );
}
