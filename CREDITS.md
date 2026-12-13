# Credits & Asset Licenses

All visual and audio assets in **Raja Rani Chit** are bundled locally inside the repository and served from the application origin (`'self'`) with zero external runtime requests.

---

## Visual Art & Illustrations

| Asset Group | Files | Source / Tool | Date | License / Usage Terms |
|---|---|---|---|---|
| **Brand Emblem & Logo** | `client/public/assets/brand/logo-emblem-256.webp`, `logo-emblem-512.webp`, `og-preview.png`, `github-banner.png`, `client/public/icons/icon-*.png` | Original prompt-generated artwork created with Google Antigravity `image-generator` (Nano Banana) + resized/composited via `sharp` | 2026-12-13 | Original fictional game artwork generated for this project; bundled locally for non-infringing game distribution. |
| **Brand SVG Vectors** | `client/public/assets/brand/logo-emblem.svg`, `logo-wordmark.svg` | Original vector SVG authored in-repo | 2026-12-13 | Project license (original work) |
| **Role Character Portraits (8 roles)** | `client/public/assets/roles/{raja,rani,mantri,senapati,vaidya,police,sevak,chor}-{256,512}.webp` | Original fictional character portraits generated with Google Antigravity `image-generator` (Nano Banana) + encoded to WebP via `sharp` | 2026-12-13 | Original fictional character illustrations; zero real-person likenesses or copyrighted IP. |
| **Player Avatars (16 portraits)** | `client/public/assets/avatars/{friend_*,lion_cub,tiger_cub,peacock_royal,monkey_detective,arcade_*,fantasy_*}-{128,256}.webp` | Original 2×2 character sheets generated with Google Antigravity `image-generator` (Nano Banana) + sliced/encoded to WebP via `sharp` | 2026-12-13 | Original fictional character portraits; bundled locally. |

---

## Audio & Sound Effects

| Asset | File | Source / Tool | Date | License |
|---|---|---|---|---|
| **Lobby Music Loop** | `client/public/audio/music-lobby.mp3` | Original procedural Bhupali folk-arcade synth stem synthesized in Node.js + encoded via `@breezystack/lamejs` (LGPL-3.0 encoder tool; output audio is original) | 2026-12-13 | Original / CC0-equivalent project audio |
| **Gameplay Music Loop** | `client/public/audio/music-gameplay.mp3` | Original procedural detective-court groove synthesized in Node.js + encoded via `@breezystack/lamejs` | 2026-12-13 | Original / CC0-equivalent project audio |
| **Final-10s Tense Loop** | `client/public/audio/music-tense.mp3` | Original procedural heartbeat & ostinato loop synthesized in Node.js + encoded via `@breezystack/lamejs` | 2026-12-13 | Original / CC0-equivalent project audio |
| **Podium Victory Fanfare** | `client/public/audio/sfx-fanfare.mp3` | Original procedural drum-roll + fanfare synthesized in Node.js + encoded via `@breezystack/lamejs` | 2026-12-13 | Original / CC0-equivalent project audio |
| **12-Cue SFX Audio Sprite** | `client/public/audio/sfx-sprite.mp3` (`shuffle`, `flip`, `tap`, `raja`, `police`, `drumroll`, `caught`, `escaped`, `tickup`, `pop`, `chat`, `beep`) | Original procedural SFX synthesized in Node.js + encoded via `@breezystack/lamejs` | 2026-12-13 | Original / CC0-equivalent project audio |

---

## Audio Playback Library

- **Howler.js** (`howler`, MIT License) — Web Audio / HTML5 Audio cross-browser playback, audio sprites, and iOS Safari / Chrome unlock handling.
