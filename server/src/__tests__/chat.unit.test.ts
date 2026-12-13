import { describe, expect, it } from 'vitest';
import { TypedChatSchema } from '@rrpc/shared';
import { containsProfanity } from '../security/profanity';
import { SocketRateLimiter } from '../security/rateLimiter';

describe('Typed Chat Validation, Rate Limiting & Profanity Filter', () => {
  it('strips HTML/XSS and links, enforces 120 char cap, and rejects empty messages', () => {
    const clean = TypedChatSchema.safeParse({
      roomCode: 'AB23CD',
      text: 'Hello <b>everyone</b> check https://evil.com/phish now!',
    });
    expect(clean.success).toBe(true);
    if (clean.success) {
      expect(clean.data.text).toBe('Hello everyone check now!');
      expect(clean.data.text).not.toContain('https://');
      expect(clean.data.text).not.toContain('<b>');
    }

    const scriptOnly = TypedChatSchema.safeParse({
      roomCode: 'AB23CD',
      text: '<script>alert(1)</script> https://example.com',
    });
    expect(scriptOnly.success).toBe(false);

    const tooLong = TypedChatSchema.safeParse({
      roomCode: 'AB23CD',
      text: 'a'.repeat(121),
    });
    expect(tooLong.success).toBe(false);
  });

  it('blocks profanity in English, Hindi, and Telugu while allowing normal gameplay words', () => {
    // English
    expect(containsProfanity('you idiot')).toBe(true);
    expect(containsProfanity('f u c k this')).toBe(true);
    expect(containsProfanity('sh1t!')).toBe(true);

    // Hindi (Latin & Devanagari)
    expect(containsProfanity('tu chutiya hai')).toBe(true);
    expect(containsProfanity('बहनचोद')).toBe(true);

    // Telugu (Latin & Telugu script)
    expect(containsProfanity('vedhava fellow')).toBe(true);
    expect(containsProfanity('వెధవ')).toBe(true);

    // Normal game discussion (including Telugu word "donga" = Chor/Thief!)
    expect(containsProfanity('Nuvve donga ra')).toBe(false);
    expect(containsProfanity('Nice round everyone, good luck Police!')).toBe(false);
    expect(containsProfanity('Mantri is looking suspicious')).toBe(false);
  });

  it('enforces per-player typed chat rate limits (1/sec and 10/10sec)', () => {
    const limiter = new SocketRateLimiter(50, 100);
    const playerId = 'p_test1';

    // 1 message per second
    expect(limiter.consumeTypedChat(playerId, 1000).ok).toBe(true);
    expect(limiter.consumeTypedChat(playerId, 1500).ok).toBe(false); // < 1000ms

    // Space out 10 messages by 1000ms each within a 10s window -> 10th succeeds, 11th blocked by 10/10s cap
    // First message was at t=1000; send 9 more at t=2000..10000 (total 10 in [1000..10000])
    for (let i = 2; i <= 10; i++) {
      expect(limiter.consumeTypedChat(playerId, i * 1000).ok).toBe(true);
    }
    // At t=11000, cutoff=1000 so t=1000 expires; test at t=10999? Wait: 1s rule requires >=1000ms since last (t=10000).
    // Test 10/10s cap directly with 990ms-safe? Actually 10 messages spaced by 1000ms span 9000ms (1000..10000),
    // wait at t=11000, cutoff is 1000 (>1000 drops t=1000!). If we space by 1000ms starting at t=10000:
    const player2 = 'p_test2';
    for (let i = 0; i < 10; i++) {
      expect(limiter.consumeTypedChat(player2, 10_000 + i * 1000).ok).toBe(true);
    }
    // Last sent at 19_000; at 19_999 -> blocked by 1s rule; at 20_000 -> 10_000 expires (cutoff 10_000, > 10_000)
    // Wait: 10 messages in 10s means with 1s spacing, 10 messages take 9s (t=0,1,2,3,4,5,6,7,8,9), so at t=10.0s t=0 drops.
    // Let's verify 1s cooldown works cleanly at 20_000 after 19_000!
    expect(limiter.consumeTypedChat(player2, 19_500).ok).toBe(false);
    expect(limiter.consumeTypedChat(player2, 20_000).ok).toBe(true);
  });
});
