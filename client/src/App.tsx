import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALLOWED_REACTIONS,
  AVATAR_COLORS,
  AVATAR_OPTIONS,
  AvatarColor,
  AvatarId,
  GAME_LIMITS,
  getRoleDeckForPlayerCount,
  PRESET_CHAT_PHRASES,
  ROLES_CONFIG,
  SupportedLanguage,
  ThemeId,
} from '@rrpc/shared';
import { soundEngine } from './audio/soundEngine';
import { AnimatedCounter } from './components/AnimatedCounter';
import { AvatarBadge } from './components/AvatarBadge';
import { CountdownRing } from './components/CountdownRing';
import { ParchiChit } from './components/ParchiChit';
import { useSocketGame } from './hooks/useSocketGame';
import { TRANSLATIONS } from './i18n/translations';

const QrShareModal = lazy(() => import('./components/QrShareModal'));
const PodiumCelebration = lazy(() => import('./components/PodiumCelebration'));

type HomeTab = 'create' | 'join' | 'practice' | 'rules' | 'settings';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const {
    connected,
    roomState,
    playerId,
    privateChit,
    errorMsg,
    setErrorMsg,
    busy,
    chatMessages,
    reactions,
    createRoom,
    joinRoom,
    fillBots,
    startGame,
    submitPoliceGuess,
    nextRound,
    playAgain,
    sendPresetChat,
    sendReaction,
    leaveRoom,
  } = useSocketGame();

  const [lang, setLang] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem('rrpc_lang');
      if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem('rrpc_theme');
      if (saved === 'parchi' || saved === 'neon' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'parchi';
  });

  const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [musicOn, setMusicOn] = useState<boolean>(() => soundEngine.isMusicEnabled());
  const [volume, setVolume] = useState<number>(() => soundEngine.getVolume());
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => soundEngine.isHapticsEnabled());

  const initialQueryRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '';
  }, []);

  const [homeTab, setHomeTab] = useState<HomeTab>(initialQueryRoom ? 'join' : 'create');
  const [playerName, setPlayerName] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('crown');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>('#d97706');
  const [joinCode, setJoinCode] = useState(initialQueryRoom);
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [totalRounds, setTotalRounds] = useState(5);

  const [chitRevealed, setChitRevealed] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [wrongShake, setWrongShake] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [showSplash, setShowSplash] = useState(true);
  const [lanInfo, setLanInfo] = useState<{ lanIp: string | null; port: number } | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sheetMinimized, setSheetMinimized] = useState(false);

  const prevPhaseRef = useRef<string | null>(null);
  const lastBeatSecRef = useRef<number>(-1);

  const t = TRANSLATIONS[lang];

  // Brief splash dismissal once mounted & connected
  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), connected ? 450 : 1400);
    return () => clearTimeout(timer);
  }, [connected]);

  // Rotate loading tips
  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % t.tips.length);
    }, 5000);
    return () => clearInterval(id);
  }, [t.tips.length]);

  // Fetch LAN IP for local Wi-Fi hosting QR
  useEffect(() => {
    fetch('/api/network-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.port === 'number') {
          setLanInfo(data);
        }
      })
      .catch(() => {});
  }, []);

  // PWA install prompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('rrpc_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem('rrpc_theme', theme);
    } catch {
      // ignore
    }
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Reset chit fold & guess sheet each round
  useEffect(() => {
    if (roomState?.phase === 'SHUFFLING') {
      setChitRevealed(false);
      setWrongShake(false);
      setSheetMinimized(false);
    }
  }, [roomState?.phase, roomState?.currentRound]);

  // Sound + shake + haptics cues on phase transitions
  useEffect(() => {
    if (!roomState) {
      prevPhaseRef.current = null;
      return;
    }
    const phase = roomState.phase;
    if (prevPhaseRef.current === phase) return;
    prevPhaseRef.current = phase;

    if (phase === 'SHUFFLING') {
      soundEngine.playShuffle();
    } else if (phase === 'REVEAL_RAJA') {
      soundEngine.playRajaReveal();
    } else if (phase === 'REVEAL_POLICE') {
      soundEngine.playPoliceReveal();
    } else if (phase === 'SUSPENSE') {
      soundEngine.playDrumRoll();
    } else if (phase === 'ROUND_RESULT' && roomState.lastRoundResult) {
      if (roomState.lastRoundResult.policeCorrect) {
        soundEngine.playCatchSuccess();
      } else {
        setWrongShake(true);
        soundEngine.playChorEscape();
        window.setTimeout(() => setWrongShake(false), 750);
      }
    } else if (phase === 'GAME_OVER') {
      soundEngine.playPodiumCelebration();
    }
  }, [roomState]);

  // Live countdown timer + last 10s heartbeat sound
  useEffect(() => {
    if (!roomState?.phaseEndsAt) {
      setSecondsLeft(0);
      lastBeatSecRef.current = -1;
      return;
    }

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((roomState.phaseEndsAt! - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (
        roomState.phase === 'POLICE_GUESS' &&
        remaining > 0 &&
        remaining <= 10 &&
        remaining !== lastBeatSecRef.current
      ) {
        lastBeatSecRef.current = remaining;
        soundEngine.playHeartbeat();
      }
    };

    updateTimer();
    const id = window.setInterval(updateTimer, 200);
    return () => clearInterval(id);
  }, [roomState?.phaseEndsAt, roomState?.phase]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (next) setMusicOn(false);
  };

  const toggleMusic = () => {
    if (muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
    const next = soundEngine.toggleMusic();
    setMusicOn(next);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    soundEngine.setVolume(val);
    if (val > 0 && muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
  };

  const toggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsOn(next);
    soundEngine.setHapticsEnabled(next);
    if (next) soundEngine.vibrate(30);
  };

  const handleToggleChit = () => {
    setChitRevealed((prev) => {
      if (!prev) soundEngine.playChitFlip();
      return !prev;
    });
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const inviteUrl = useMemo(() => {
    if (!roomState || typeof window === 'undefined') return '';
    return `${window.location.origin}/?room=${roomState.roomCode}`;
  }, [roomState]);

  const lanInviteUrl = useMemo(() => {
    if (!roomState || !lanInfo?.lanIp) return null;
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return null;
    }
    return `http://${lanInfo.lanIp}:${lanInfo.port}/?room=${roomState.roomCode}`;
  }, [roomState, lanInfo]);

  const handleCopyInvite = async () => {
    const target = lanInviteUrl || inviteUrl;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopiedInvite(true);
      soundEngine.playButtonTap();
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // ignore
    }
  };

  // Keyboard navigation across court seats / suspect buttons
  const handleCourtKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const focusables = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[data-court-focusable="true"]:not(:disabled)')
    );
    if (focusables.length === 0) return;
    const idx = focusables.indexOf(document.activeElement as HTMLElement);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = idx === -1 ? 0 : (idx + delta + focusables.length) % focusables.length;
    e.preventDefault();
    focusables[nextIdx]?.focus();
  };

  const isHost = Boolean(roomState && playerId && roomState.hostPlayerId === playerId);
  const isPolice = Boolean(roomState && playerId && roomState.policePlayerId === playerId);
  const previewDeck = useMemo(() => getRoleDeckForPlayerCount(maxPlayers), [maxPlayers]);
  const eligibleSuspects = useMemo(() => {
    if (!roomState || !isPolice || roomState.phase !== 'POLICE_GUESS') return [];
    return roomState.players.filter((p) => p.id !== playerId && p.id !== roomState.rajaPlayerId);
  }, [roomState, isPolice, playerId]);

  const sortedStandings = useMemo(() => {
    if (!roomState) return [];
    return [...roomState.players].sort((a, b) => b.score - a.score || a.seatIndex - b.seatIndex);
  }, [roomState]);

  const spotlightActive =
    roomState?.phase === 'REVEAL_RAJA' || roomState?.phase === 'REVEAL_POLICE';

  return (
    <div
      className={[
        'app-shell',
        `theme-${theme}`,
        reduceMotion ? 'reduce-motion' : '',
        wrongShake ? 'court-shake' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-theme={theme}
    >
      {/* Brief non-blocking splash / court tips strip */}
      {showSplash && !roomState && (
        <div className="splash-strip" role="status" aria-live="polite">
          <span className="splash-icon" aria-hidden="true">
            👑
          </span>
          <div>
            <strong>{t.loadingTipLabel}:</strong> {t.tips[tipIndex]}
          </div>
        </div>
      )}

      <header className="top-bar">
        <div className="brand">
          <span className="brand-crest" aria-hidden="true">
            👑
          </span>
          <div>
            <h1 className="brand-title">{t.appTitle}</h1>
            <p className="brand-sub">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="top-controls">
          {installPrompt && (
            <button
              type="button"
              className="pill-btn pill-accent"
              onClick={() => void handleInstallPwa()}
              data-testid="install-pwa-btn"
            >
              📲 {t.installApp}
            </button>
          )}

          <div className="lang-switch" role="group" aria-label="Language">
            {(['en', 'te', 'hi'] as SupportedLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                className={`pill-btn ${lang === code ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.playButtonTap();
                  setLang(code);
                }}
              >
                {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`pill-btn ${musicOn ? 'active' : ''}`}
            onClick={toggleMusic}
            title={musicOn ? t.musicOn : t.musicOff}
          >
            🎵
          </button>

          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              soundEngine.playButtonTap();
              setShowGuideModal(true);
            }}
            aria-label={t.howToPlay}
            title={t.howToPlay}
            data-testid="open-guide-btn"
          >
            ❓ {t.howToPlayTab}
          </button>

          <button
            type="button"
            className="pill-btn"
            onClick={toggleMute}
            aria-label={muted ? t.unmuteSound : t.muteSound}
            title={muted ? t.unmuteSound : t.muteSound}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      {!connected && (
        <div className="banner banner-warn" role="status">
          Connecting to royal court server...
        </div>
      )}

      {errorMsg && (
        <div className="banner banner-error" role="alert">
          <span>{errorMsg}</span>
          <button type="button" className="btn-close-inline" onClick={() => setErrorMsg(null)}>
            ✕
          </button>
        </div>
      )}

      <main className="main-stage">
        {!roomState ? (
          <div className="home-grid">
            <section className="royal-panel auth-panel">
              <div className="tab-row home-tabs" role="tablist">
                {(
                  [
                    ['create', t.createRoom],
                    ['join', t.joinRoom],
                    ['practice', t.practiceSolo],
                    ['rules', t.howToPlayTab],
                    ['settings', t.settingsTab],
                  ] as [HomeTab, string][]
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={homeTab === tabKey}
                    className={`tab-btn ${homeTab === tabKey ? 'active' : ''}`}
                    onClick={() => {
                      soundEngine.playButtonTap();
                      setHomeTab(tabKey);
                      setErrorMsg(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {homeTab === 'rules' ? (
                <div className="rules-tab-content">
                  <h2>{t.howToPlay}</h2>
                  <p className="rules-copy">{t.rulesSummary}</p>
                  <div className="guide-steps-list">
                    {t.guideSteps.map((step) => (
                      <div key={step.title} className="guide-step-card">
                        <span className="guide-step-icon" aria-hidden="true">
                          {step.icon}
                        </span>
                        <div>
                          <strong>{step.title}</strong>
                          <p>{step.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="tip-card">{t.scoringRuleBox}</div>
                  <div className="roles-preview">
                    {previewDeck.map((role) => (
                      <div
                        key={role.id}
                        className="role-chip"
                        style={{ '--role-accent': role.accentColor } as React.CSSProperties}
                      >
                        <span>{role.emoji}</span>
                        <span>{t.roles[role.id]}</span>
                        <strong>{role.points}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : homeTab === 'settings' ? (
                <div className="settings-stack" data-testid="settings-panel">
                  <div className="field">
                    <span>{t.themeLabel}</span>
                    <div className="theme-pills">
                      {(['parchi', 'neon', 'dark'] as ThemeId[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          className={`btn btn-sm ${theme === id ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => {
                            soundEngine.playButtonTap();
                            setTheme(id);
                          }}
                          data-testid={`theme-btn-${id}`}
                        >
                          {t.themes[id]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="field">
                    <span>
                      {t.volumeLabel}: <strong>{Math.round(volume * 100)}%</strong>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(volume * 100)}
                      onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                    />
                  </label>

                  <div className="settings-toggles">
                    <button
                      type="button"
                      className={`btn btn-sm ${!muted ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={toggleMute}
                    >
                      {muted ? `🔇 ${t.unmuteSound}` : `🔊 ${t.muteSound}`}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${musicOn ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={toggleMusic}
                    >
                      🎵 {musicOn ? t.musicOn : t.musicOff}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${hapticsOn ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={toggleHaptics}
                    >
                      📳 {t.hapticsLabel}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${reduceMotion ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setReduceMotion((v) => !v)}
                    >
                      ✨ {t.reduceMotion}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    soundEngine.playButtonTap();
                    if (homeTab === 'create') {
                      void createRoom({
                        playerName,
                        avatarId,
                        avatarColor,
                        maxPlayers,
                        totalRounds,
                        practiceMode: false,
                      });
                    } else if (homeTab === 'practice') {
                      void createRoom({
                        playerName,
                        avatarId,
                        avatarColor,
                        maxPlayers,
                        totalRounds,
                        practiceMode: true,
                      });
                    } else {
                      void joinRoom({ roomCode: joinCode, playerName, avatarId, avatarColor });
                    }
                  }}
                >
                  <label className="field">
                    <span>{t.yourName}</span>
                    <input
                      type="text"
                      required
                      minLength={GAME_LIMITS.MIN_NAME_LENGTH}
                      maxLength={GAME_LIMITS.MAX_NAME_LENGTH}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      data-testid="player-name-input"
                    />
                  </label>

                  {/* Avatar & Colour Picker */}
                  <div className="avatar-picker-box">
                    <div className="avatar-picker-head">
                      <span>{t.chooseAvatar}</span>
                      <AvatarBadge avatarId={avatarId} color={avatarColor} size="md" />
                    </div>
                    <div className="avatar-grid" role="radiogroup" aria-label={t.chooseAvatar}>
                      {AVATAR_OPTIONS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          role="radio"
                          aria-checked={avatarId === av.id}
                          aria-label={av.label}
                          className={`avatar-pick-btn ${avatarId === av.id ? 'selected' : ''}`}
                          onClick={() => {
                            soundEngine.playButtonTap();
                            setAvatarId(av.id);
                          }}
                          data-testid={`avatar-pick-${av.id}`}
                        >
                          <AvatarBadge avatarId={av.id} color={avatarColor} size="sm" />
                        </button>
                      ))}
                    </div>
                    <div className="color-swatches" role="radiogroup" aria-label={t.chooseColor}>
                      {AVATAR_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          role="radio"
                          aria-checked={avatarColor === col}
                          aria-label={`Color ${col}`}
                          className={`color-swatch ${avatarColor === col ? 'selected' : ''}`}
                          style={{ backgroundColor: col }}
                          onClick={() => {
                            soundEngine.playButtonTap();
                            setAvatarColor(col);
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {homeTab === 'join' ? (
                    <label className="field">
                      <span>{t.roomCode}</span>
                      <input
                        type="text"
                        required
                        minLength={GAME_LIMITS.ROOM_CODE_LENGTH}
                        maxLength={GAME_LIMITS.ROOM_CODE_LENGTH}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder={t.roomCodePlaceholder}
                        data-testid="room-code-input"
                      />
                    </label>
                  ) : (
                    <>
                      <div className="split-fields">
                        <label className="field">
                          <span>
                            {t.playersCount}: <strong>{maxPlayers}</strong>
                          </span>
                          <input
                            type="range"
                            min={GAME_LIMITS.MIN_PLAYERS}
                            max={GAME_LIMITS.MAX_PLAYERS}
                            value={maxPlayers}
                            onChange={(e) => setMaxPlayers(Number(e.target.value))}
                            data-testid="max-players-range"
                          />
                          <div className="range-labels">
                            <span>5</span>
                            <span>6</span>
                            <span>7</span>
                            <span>8</span>
                          </div>
                        </label>

                        <label className="field">
                          <span>
                            {t.roundsCount}: <strong>{totalRounds}</strong>
                          </span>
                          <input
                            type="range"
                            min={GAME_LIMITS.MIN_ROUNDS}
                            max={GAME_LIMITS.MAX_ROUNDS}
                            value={totalRounds}
                            onChange={(e) => setTotalRounds(Number(e.target.value))}
                            data-testid="total-rounds-range"
                          />
                          <div className="range-labels">
                            <span>1</span>
                            <span>10</span>
                            <span>20</span>
                          </div>
                        </label>
                      </div>

                      {homeTab === 'practice' && <p className="muted-text">{t.practiceDesc}</p>}
                    </>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary btn-lg btn-arcade"
                    disabled={busy || !connected}
                    data-testid="submit-home-btn"
                  >
                    {homeTab === 'create'
                      ? t.createBtn
                      : homeTab === 'practice'
                        ? t.practiceBtn
                        : t.joinBtn}
                  </button>
                </form>
              )}
            </section>

            <section className="royal-panel rules-panel">
              <h2>{t.howToPlay}</h2>
              <p className="rules-copy">{t.rulesSummary}</p>
              <div className="guide-steps-list compact-guide">
                {t.guideSteps.map((step) => (
                  <div key={step.title} className="guide-step-card">
                    <span className="guide-step-icon" aria-hidden="true">
                      {step.icon}
                    </span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="roles-preview">
                {previewDeck.map((role) => (
                  <div
                    key={role.id}
                    className="role-chip"
                    style={{ '--role-accent': role.accentColor } as React.CSSProperties}
                  >
                    <span>{role.emoji}</span>
                    <span>{t.roles[role.id]}</span>
                    <strong>{role.points}</strong>
                  </div>
                ))}
              </div>
              <div className="tip-card">
                <strong>💡 {t.loadingTipLabel}:</strong> {t.tips[tipIndex]}
              </div>
            </section>
          </div>
        ) : roomState.phase === 'GAME_OVER' && roomState.gameOver ? (
          <Suspense fallback={<div className="royal-panel">Loading celebration...</div>}>
            <PodiumCelebration
              gameOver={roomState.gameOver}
              isHost={isHost}
              reduceMotion={reduceMotion}
              onPlayAgain={() => void playAgain()}
              onLeave={() => void leaveRoom()}
              t={t}
            />
          </Suspense>
        ) : (
          <div className="game-layout">
            {/* Room Top Strip */}
            <section className="royal-panel room-strip">
              <div className="room-meta">
                <div className="room-code-pill">
                  <span>{t.roomCode}:</span>
                  <strong data-testid="active-room-code">{roomState.roomCode}</strong>
                </div>
                {roomState.currentRound > 0 && (
                  <div className="round-pill" data-testid="round-indicator">
                    {t.roundLabel} {roomState.currentRound} / {roomState.totalRounds}
                  </div>
                )}
                {lanInviteUrl && (
                  <span className="lan-badge" title={lanInviteUrl}>
                    📶 {lanInfo?.lanIp}:{lanInfo?.port}
                  </span>
                )}
              </div>

              <div className="room-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowQrModal(true)}
                >
                  📱 {t.shareInvite}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyInvite}>
                  🔗 {copiedInvite ? t.copied : t.copyLink}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void leaveRoom()}
                  data-testid="leave-room-btn"
                >
                  {t.leaveRoom}
                </button>
              </div>
            </section>

            {/* Lobby View */}
            {roomState.phase === 'LOBBY' ? (
              <section className="royal-panel lobby-panel">
                <div className="lobby-head">
                  <h2>{t.lobbyTitle}</h2>
                  <span className="seat-counter">
                    {roomState.players.length} / {roomState.maxPlayers} {t.playersCount}
                  </span>
                </div>

                <div className="seats-grid lobby-seats-grid">
                  {Array.from({ length: roomState.maxPlayers }).map((_, idx) => {
                    const p = roomState.players[idx];
                    if (!p) {
                      return (
                        <div key={`empty-${idx}`} className="seat-card is-empty">
                          <span className="seat-num">#{idx + 1}</span>
                          <span className="muted-text">...</span>
                        </div>
                      );
                    }
                    return (
                      <div key={p.id} className={`seat-card ${p.id === playerId ? 'is-me' : ''}`}>
                        <div className="seat-title-row">
                          <div className="seat-identity">
                            <AvatarBadge avatarId={p.avatarId} color={p.avatarColor} size="sm" />
                            <strong>{p.name}</strong>
                          </div>
                          <div className="badge-group">
                            {p.id === playerId && <span className="badge badge-you">{t.youBadge}</span>}
                            {p.isHost && <span className="badge badge-host">{t.hostBadge}</span>}
                            {p.isBot && <span className="badge badge-bot">{t.botBadge}</span>}
                          </div>
                        </div>
                        <span className="seat-sub">Seat #{idx + 1}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="lobby-footer">
                  {isHost ? (
                    <div className="lobby-host-btns">
                      {roomState.players.length < roomState.maxPlayers && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-arcade"
                          onClick={() => void fillBots()}
                          data-testid="fill-bots-btn"
                        >
                          🤖 {t.fillBots}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-primary btn-lg btn-arcade"
                        disabled={roomState.players.length < roomState.maxPlayers}
                        onClick={() => void startGame()}
                        data-testid="start-game-btn"
                      >
                        🎴 {t.startGame}
                      </button>
                    </div>
                  ) : (
                    <p className="muted-text">
                      {roomState.players.length < roomState.maxPlayers
                        ? t.waitingForPlayers
                        : t.waitingForHost}
                    </p>
                  )}
                </div>
              </section>
            ) : (
              /* Active Round Arena: Adaptive Phone / Tablet / Desktop Royal Court Table */
              <div className="arena-columns">
                <div className="arena-main">
                  {/* Royal Court Table Stage + Seats */}
                  <section
                    className={`royal-panel court-table-panel ${spotlightActive ? 'has-spotlight-veil' : ''}`}
                    onKeyDown={handleCourtKeyDown}
                  >
                    {/* Floating emoji reactions across screen */}
                    <div className="floating-reactions" aria-live="polite">
                      {reactions.map((rx) => (
                        <span key={rx.id} className="floating-rx">
                          {rx.emoji} <small>{rx.playerName}</small>
                        </span>
                      ))}
                    </div>

                    {/* Center Stage Banner */}
                    <div className={`table-center-stage phase-${roomState.phase.toLowerCase()}`}>
                      {roomState.phase === 'SHUFFLING' && (
                        <div className="shuffle-stage">
                          <h2>{t.shufflingTitle}</h2>
                          <p>{t.shufflingDesc}</p>
                          <div className="tossed-chits-floor" aria-hidden="true">
                            {roomState.players.map((p, i) => (
                              <span
                                key={p.id}
                                className="floor-chit"
                                style={
                                  {
                                    '--i': i,
                                    '--total': roomState.players.length,
                                  } as React.CSSProperties
                                }
                              >
                                📜
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {roomState.phase === 'REVEAL_RAJA' && (
                        <div className="dramatic-reveal spotlight-reveal">
                          <span className="reveal-big-emoji" aria-hidden="true">
                            👑
                          </span>
                          <h2>{t.rajaAnnounced}</h2>
                          <p className="reveal-highlight">
                            {roomState.players.find((p) => p.id === roomState.rajaPlayerId)?.name}
                          </p>
                        </div>
                      )}

                      {roomState.phase === 'REVEAL_POLICE' && (
                        <div className="dramatic-reveal spotlight-reveal">
                          <span className="reveal-big-emoji" aria-hidden="true">
                            🛡️
                          </span>
                          <h2>{t.policeAnnounced}</h2>
                          <p className="reveal-highlight">
                            {roomState.players.find((p) => p.id === roomState.policePlayerId)?.name}
                          </p>
                        </div>
                      )}

                      {roomState.phase === 'POLICE_GUESS' && (
                        <div className="hunt-stage">
                          <div className="hunt-head">
                            <div>
                              <h2>{t.policeHuntTitle}</h2>
                              <p>{isPolice ? t.policeYouPick : t.waitingPolicePick}</p>
                            </div>
                            <CountdownRing
                              secondsLeft={secondsLeft}
                              totalSeconds={roomState.guessDurationSeconds}
                            />
                          </div>
                        </div>
                      )}

                      {roomState.phase === 'SUSPENSE' && (
                        <div className="dramatic-reveal suspense-pulse">
                          <span className="reveal-big-emoji" aria-hidden="true">
                            🥁
                          </span>
                          <h2>{t.suspenseTitle}</h2>
                          <p>{t.suspenseDesc}</p>
                        </div>
                      )}

                      {roomState.phase === 'ROUND_RESULT' && roomState.lastRoundResult && (
                        <div className="result-banner" data-testid="round-result-banner">
                          <div className="verdict-row">
                            <span className="reveal-big-emoji" aria-hidden="true">
                              {roomState.lastRoundResult.policeCorrect ? '🚔' : '🎭'}
                            </span>
                            <div>
                              <h2>
                                {roomState.lastRoundResult.policeCorrect
                                  ? t.chorCaught
                                  : t.chorEscaped}
                              </h2>
                              {roomState.lastRoundResult.timedOut && (
                                <p className="muted-text">{t.timedOutNote}</p>
                              )}
                            </div>
                          </div>

                          <div className="mvp-badge">
                            <span>🌟 {t.roundMvp}: </span>
                            <strong>
                              {
                                roomState.players.find(
                                  (p) => p.id === roomState.lastRoundResult!.mvpPlayerId
                                )?.name
                              }
                            </strong>
                            <span>
                              {' '}
                              (
                              {roomState.lastRoundResult.mvpReason === 'CLUTCH_CATCH'
                                ? t.clutchCatch
                                : t.greatEscape}
                              )
                            </span>
                          </div>

                          <div className="round-reveals-list">
                            {roomState.lastRoundResult.reveals.map((item) => {
                              const roleDef = ROLES_CONFIG[item.roleId];
                              return (
                                <div key={item.playerId} className="round-reveal-row">
                                  <span>
                                    {roleDef.emoji} <strong>{item.playerName}</strong> —{' '}
                                    {t.roles[item.roleId]}
                                  </span>
                                  <span className="delta-pts">+{item.roundPoints}</span>
                                </div>
                              );
                            })}
                          </div>

                          {isHost && (
                            <button
                              type="button"
                              className="btn btn-primary btn-arcade"
                              onClick={() => void nextRound()}
                              data-testid="next-round-btn"
                            >
                              {roomState.currentRound < roomState.totalRounds
                                ? t.nextRound
                                : t.viewFinalPodium}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Seats Grid (2-col on mobile portrait; radial round-table on desktop) */}
                    <div
                      className="seats-grid table-seats-ring"
                      style={{ '--player-count': roomState.players.length } as React.CSSProperties}
                    >
                      {roomState.players.map((p, idx) => {
                        const isSelf = p.id === playerId;
                        const isRaja = p.id === roomState.rajaPlayerId;
                        const isSeatPolice = p.id === roomState.policePlayerId;
                        const isAccused = p.id === roomState.policeGuessTargetId;
                        const canAccuse =
                          roomState.phase === 'POLICE_GUESS' && isPolice && !isSelf && !isRaja;

                        const revealedDef = p.revealedRole ? ROLES_CONFIG[p.revealedRole] : null;
                        const angleDeg = (360 / Math.max(1, roomState.players.length)) * idx - 90;

                        return (
                          <div
                            key={p.id}
                            className={[
                              'seat-card',
                              'table-seat-node',
                              isSelf ? 'is-me' : '',
                              isRaja ? 'is-raja' : '',
                              isSeatPolice ? 'is-police' : '',
                              isAccused ? 'is-accused' : '',
                              canAccuse ? 'can-accuse' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            style={{ '--seat-angle': `${angleDeg}deg` } as React.CSSProperties}
                            data-testid={`seat-${p.id}`}
                          >
                            <div className="seat-title-row">
                              <div className="seat-identity">
                                <AvatarBadge avatarId={p.avatarId} color={p.avatarColor} size="sm" />
                                <strong>{p.name}</strong>
                              </div>
                              <span className="seat-score">
                                <AnimatedCounter value={p.score} reduceMotion={reduceMotion} />{' '}
                                {t.pointsSuffix}
                              </span>
                            </div>

                            <div className="badge-group">
                              {isSelf && <span className="badge badge-you">{t.youBadge}</span>}
                              {p.isHost && <span className="badge badge-host">{t.hostBadge}</span>}
                              {p.isBot && <span className="badge badge-bot">{t.botBadge}</span>}
                              {!p.connected && (
                                <span className="badge badge-offline">{t.offlineBadge}</span>
                              )}
                            </div>

                            <div className="seat-role-slot">
                              {revealedDef ? (
                                <span
                                  className="revealed-role-tag"
                                  style={{ '--role-accent': revealedDef.accentColor } as React.CSSProperties}
                                >
                                  {revealedDef.emoji} {t.roles[revealedDef.id]}
                                </span>
                              ) : (
                                <span className="secret-chit-tag">📜 ?</span>
                              )}

                              {canAccuse && (
                                <button
                                  type="button"
                                  data-court-focusable="true"
                                  className="btn btn-accuse btn-sm desktop-only-accuse"
                                  onClick={() => void submitPoliceGuess(p.id)}
                                  data-testid={`accuse-btn-${p.id}`}
                                >
                                  🎯 {t.arrestBtn}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>

                {/* Right / Bottom Dock: Secret Parchi + Live Leaderboard + Social */}
                <aside className="arena-sidebar">
                  <div className="royal-panel parchi-sticky-card">
                    <ParchiChit
                      chit={privateChit}
                      revealed={chitRevealed}
                      onToggleReveal={handleToggleChit}
                      t={t}
                    />
                  </div>

                  {/* Desktop & Tablet Side Leaderboard */}
                  <div className="royal-panel sidebar-leaderboard">
                    <h3>{t.leaderboard}</h3>
                    <div className="mini-standings">
                      {sortedStandings.map((p, idx) => (
                        <div key={p.id} className="mini-standing-row">
                          <span>#{idx + 1}</span>
                          <span className="mini-standing-name">
                            <AvatarBadge avatarId={p.avatarId} color={p.avatarColor} size="sm" />
                            <span>{p.name}</span>
                          </span>
                          <strong>{p.score}</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="royal-panel social-panel">
                    <h3>{t.quickChat}</h3>
                    <div className="reaction-bar">
                      {ALLOWED_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className="rx-btn"
                          onClick={() => void sendReaction(emoji)}
                          aria-label={`React ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    <div className="preset-phrases">
                      {PRESET_CHAT_PHRASES.map((phrase) => (
                        <button
                          key={phrase.id}
                          type="button"
                          className="phrase-btn"
                          onClick={() => void sendPresetChat(phrase.id)}
                        >
                          {t.chat[phrase.id]}
                        </button>
                      ))}
                    </div>

                    {chatMessages.length > 0 && (
                      <div className="chat-feed" aria-live="polite">
                        {chatMessages.slice(-4).map((m) => (
                          <div key={m.id} className="chat-line">
                            <strong>{m.playerName}:</strong> <span>{t.chat[m.phraseId]}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Portrait Bottom Sheet for Police Suspect Selection */}
      {eligibleSuspects.length > 0 && (
        <div
          className={`guess-bottom-sheet ${sheetMinimized ? 'is-minimized' : ''}`}
          role="region"
          aria-label={t.guessSheetTitle}
          data-testid="guess-bottom-sheet"
        >
          <div className="sheet-header">
            <span>🎯 {t.guessSheetTitle} ({secondsLeft}s)</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setSheetMinimized((v) => !v)}
            >
              {sheetMinimized ? '▲' : '▼'}
            </button>
          </div>
          {!sheetMinimized && (
            <div className="sheet-suspects">
              {eligibleSuspects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="btn btn-accuse sheet-suspect-btn"
                  onClick={() => void submitPoliceGuess(s.id)}
                  data-testid={`sheet-accuse-${s.id}`}
                >
                  <AvatarBadge avatarId={s.avatarId} color={s.avatarColor} size="sm" />
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showGuideModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.howToPlay}
          onClick={() => setShowGuideModal(false)}
        >
          <div className="modal-card guide-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>👑 {t.howToPlay}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="guide-steps-list">
              {t.guideSteps.map((step) => (
                <div key={step.title} className="guide-step-card">
                  <span className="guide-step-icon" aria-hidden="true">
                    {step.icon}
                  </span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="tip-card">{t.scoringRuleBox}</div>
            <button
              type="button"
              className="btn btn-primary btn-arcade guide-close-btn"
              onClick={() => setShowGuideModal(false)}
            >
              {t.closeLabel}
            </button>
          </div>
        </div>
      )}

      {showQrModal && roomState && (
        <Suspense fallback={null}>
          <QrShareModal
            roomCode={roomState.roomCode}
            inviteUrl={inviteUrl}
            lanInviteUrl={lanInviteUrl}
            onClose={() => setShowQrModal(false)}
            t={t}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
