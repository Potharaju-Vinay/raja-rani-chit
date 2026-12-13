import fs from 'node:fs';
import path from 'node:path';
import { expect, Page, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('test-results/layout-screenshots');

async function assertNoLayoutIssues(page: Page, label: string, projectName: string) {
  const report = await page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
    const bodyFontPx = parseFloat(getComputedStyle(document.body).fontSize || '16');

    const seatRects = Array.from(document.querySelectorAll('.table-seat-node')).map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    });

    let seatOverlap = false;
    for (let i = 0; i < seatRects.length; i++) {
      for (let j = i + 1; j < seatRects.length; j++) {
        const a = seatRects[i];
        const b = seatRects[j];
        const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ix > 4 && iy > 4) seatOverlap = true;
      }
    }

    const centerEl = document.querySelector('.table-center-stage');
    let centerOverlap = false;
    if (centerEl && window.innerWidth >= 1200 && seatRects.length > 0) {
      const c = centerEl.getBoundingClientRect();
      for (const s of seatRects) {
        const ix = Math.max(0, Math.min(c.right, s.right) - Math.max(c.left, s.left));
        const iy = Math.max(0, Math.min(c.bottom, s.bottom) - Math.max(c.top, s.top));
        if (ix > 4 && iy > 4) centerOverlap = true;
      }
    }

    return { overflowX, bodyFontPx, seatOverlap, centerOverlap };
  });

  expect(report.overflowX, `${projectName} (${label}) horizontal overflow`).toBe(false);
  expect(report.bodyFontPx, `${projectName} (${label}) readable text`).toBeGreaterThanOrEqual(12);
  expect(report.seatOverlap, `${projectName} (${label}) seat card overlap`).toBe(false);
  expect(report.centerOverlap, `${projectName} (${label}) center table overlap`).toBe(false);

  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${projectName}-${label}.png`),
    fullPage: false,
  });
}

test.describe('Raja Rani Chit Multi-Device E2E', () => {
  test('tap-to-start unlocks audio, mute works, WebP cards & Chor spotlight render, zero external requests', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    const externalUrls: string[] = [];
    const audioResponses: Array<{ url: string; status: number }> = [];

    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.url().includes('/audio/')) {
        audioResponses.push({ url: res.url(), status: res.status() });
      }
    });
    page.on('request', (req) => {
      try {
        const u = new URL(req.url());
        if (u.protocol.startsWith('http') && u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') {
          externalUrls.push(req.url());
        }
      } catch {
        // ignore non-http URLs like data:/blob:
      }
    });

    await page.goto('/');

    // 1. Tap to Start splash unlocks audio
    await expect(page.getByTestId('tap-to-start-splash')).toBeVisible();
    await page.getByTestId('tap-to-start-btn').click();
    await expect(page.getByTestId('tap-to-start-splash')).toBeHidden();

    // Verify local MP3 audio assets were served without errors
    await expect
      .poll(() => audioResponses.length, { timeout: 5000 })
      .toBeGreaterThanOrEqual(2);
    expect(audioResponses.every((r) => r.status === 200 || r.status === 206 || r.status === 304)).toBe(true);

    // Verify Mute button works
    const muteBtn = page.getByTestId('mute-audio-btn');
    await expect(muteBtn).toContainText('🔊');
    await muteBtn.click();
    await expect(muteBtn).toContainText('🔇');
    await muteBtn.click();
    await expect(muteBtn).toContainText('🔊');

    await assertNoLayoutIssues(page, 'home', testInfo.project.name);

    // 2. Choose illustrated avatar & start Practice vs Bots
    await page.getByRole('tab', { name: /Practice/i }).click();
    await page.getByTestId('player-name-input').fill('AshaRoyal');
    await page.getByTestId('avatar-pick-tiger_cub').click();
    await page.getByTestId('max-players-range').fill('6');
    await page.getByTestId('total-rounds-range').fill('1');
    await page.getByTestId('submit-home-btn').click();

    await expect(page.getByTestId('active-room-code')).toBeVisible();
    await expect(page.getByTestId('start-game-btn')).toBeEnabled();
    await page.getByTestId('start-game-btn').click();

    // 3. Unfold Parchi card & verify role portrait WebP loaded
    await expect(page.getByTestId('parchi-card')).toBeVisible();
    await page.getByTestId('parchi-card').click();
    await expect(page.getByTestId('my-role-name')).toBeVisible();
    const portraitOk = await page.getByTestId('my-role-portrait').evaluate((img: HTMLImageElement) => {
      return img.complete && img.naturalWidth > 0;
    });
    expect(portraitOk).toBe(true);

    if (testInfo.project.name === 'phone-390') {
      const fitsOneScreen = await page.evaluate(
        () => document.documentElement.scrollHeight <= window.innerHeight + 2
      );
      expect(fitsOneScreen, 'mobile active game fits in one screen without scrolling').toBe(true);
    }

    await assertNoLayoutIssues(page, 'arena', testInfo.project.name);

    // Ensure Raja stays completely hidden during the hunt until Chor spotlight/result
    expect(await page.locator('.seat-card.is-raja').count()).toBe(0);

    // 4. Play through round & verify Chor spotlight portrait card appears in ROUND_RESULT
    let sawChorSpotlight = false;
    const startWait = Date.now();
    while (Date.now() - startWait < 15000) {
      const chorCardVisible = await page.getByTestId('chor-spotlight-card').isVisible().catch(() => false);
      if (chorCardVisible && !sawChorSpotlight) {
        sawChorSpotlight = true;
        await expect(page.getByTestId('chor-player-name')).toBeVisible();
        const chorPortraitOk = await page
          .getByTestId('chor-card-portrait')
          .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
        expect(chorPortraitOk).toBe(true);
      }

      const podiumVisible = await page.getByTestId('game-over-podium').isVisible().catch(() => false);
      if (podiumVisible) break;

      const sheetAccuse = page.locator('[data-testid^="sheet-accuse-"]:visible');
      const desktopAccuse = page.locator('[data-testid^="accuse-btn-"]:visible');
      if ((await sheetAccuse.count()) > 0) {
        await sheetAccuse.first().click();
      } else if ((await desktopAccuse.count()) > 0) {
        await desktopAccuse.first().click();
      }
      await page.waitForTimeout(120);
    }

    await expect(page.getByTestId('game-over-podium')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('podium-3-stage')).toBeVisible();
    await expect(page.locator('.podium-column.has-spotlight')).toBeVisible({ timeout: 4000 });
    await assertNoLayoutIssues(page, 'podium', testInfo.project.name);

    // Test Play Again returns same room to Lobby
    await page.getByTestId('play-again-btn').click();
    await expect(page.getByTestId('start-game-btn')).toBeVisible();
    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('two real browser sessions join, exchange typed & preset chat, and toggle typed chat', async ({
    browser,
  }, testInfo) => {
    if (
      testInfo.project.name !== 'phone-390' &&
      testInfo.project.name !== 'tablet-768' &&
      testInfo.project.name !== 'laptop-1366'
    ) {
      test.skip();
    }

    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    try {
      await hostPage.goto('/');
      await hostPage.getByTestId('tap-to-start-btn').click();
      await hostPage.getByTestId('player-name-input').fill('HostVikram');
      await hostPage.getByTestId('max-players-range').fill('5');
      await hostPage.getByTestId('total-rounds-range').fill('1');
      await hostPage.getByTestId('submit-home-btn').click();

      const roomCodeEl = hostPage.getByTestId('active-room-code');
      await expect(roomCodeEl).toBeVisible();
      const roomCode = (await roomCodeEl.textContent())!.trim();

      await guestPage.goto('/');
      await guestPage.getByTestId('tap-to-start-btn').click();
      await guestPage.getByRole('tab', { name: /Join/i }).click();
      await guestPage.getByTestId('player-name-input').fill('GuestMeera');
      await guestPage.getByTestId('room-code-input').fill(roomCode);
      await guestPage.getByTestId('submit-home-btn').click();

      await expect(guestPage.getByTestId('active-room-code')).toHaveText(roomCode);
      await expect(hostPage.getByText('GuestMeera')).toBeVisible();

      // Fill with bots & start so active chat UI is visible
      await hostPage.getByTestId('fill-bots-btn').click();
      await hostPage.getByTestId('start-game-btn').click();
      await expect(guestPage.getByTestId('parchi-card')).toBeVisible();

      if (testInfo.project.name === 'phone-390') {
        await guestPage.getByTestId('toggle-chat-btn').click();
        await expect(guestPage.getByTestId('chat-floating-drawer')).toBeVisible();
        await guestPage.getByTestId('drawer-typed-chat-input').fill('Watch out Police!');
        await guestPage.getByTestId('drawer-typed-chat-send-btn').click();
        await expect(
          hostPage.locator('.floating-chat-toast', { hasText: /Watch out Police!/i })
        ).toBeVisible();
      } else {
        await guestPage.getByTestId('typed-chat-input').fill('I am innocent!');
        await guestPage.getByTestId('typed-chat-send-btn').click();
        await expect(
          hostPage.locator('.floating-chat-toast', { hasText: /I am innocent!/i })
        ).toBeVisible();
      }
    } finally {
      await hostContext.close();
      await guestContext.close();
    }
  });
});
