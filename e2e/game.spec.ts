import fs from 'node:fs';
import path from 'node:path';
import { expect, Page, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('test-results/layout-screenshots');

async function assertNoLayoutIssues(page: Page, label: string, projectName: string) {
  const report = await page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
    const bodyFontPx = parseFloat(getComputedStyle(document.body).fontSize || '16');

    // Verify no two seat cards overlap each other or the center stage on desktop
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

test.describe('Raja Rani Police Chor Multi-Device E2E', () => {
  test('plays full Practice vs Bots match with avatar, theme, 3-stage podium, and Play Again', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await assertNoLayoutIssues(page, 'home', testInfo.project.name);

    // Check Settings tab & Neon Royal theme switch on first desktop run
    if (testInfo.project.name === 'laptop-1366') {
      await page.getByRole('tab', { name: /Settings/i }).click();
      await page.getByTestId('theme-btn-neon').click();
      await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'neon');
    }

    // Practice vs Bots tab + Avatar picker
    await page.getByRole('tab', { name: /Practice/i }).click();
    await page.getByTestId('player-name-input').fill('AshaRoyal');
    await page.getByTestId('avatar-pick-tiger').click();
    await page.getByTestId('max-players-range').fill('6');
    await page.getByTestId('total-rounds-range').fill('1');
    await page.getByTestId('submit-home-btn').click();

    await expect(page.getByTestId('active-room-code')).toBeVisible();
    await expect(page.getByTestId('start-game-btn')).toBeEnabled();
    await assertNoLayoutIssues(page, 'lobby', testInfo.project.name);
    await page.getByTestId('start-game-btn').click();

    // Unfold private parchi chit and capture active arena layout
    await expect(page.getByTestId('parchi-card')).toBeVisible();
    await page.getByTestId('parchi-card').click();
    await expect(page.getByTestId('my-role-name')).toBeVisible();

    if (testInfo.project.name === 'phone-390') {
      const fitsOneScreen = await page.evaluate(
        () => document.documentElement.scrollHeight <= window.innerHeight + 2
      );
      expect(fitsOneScreen, 'mobile active game fits in one screen without scrolling').toBe(true);
    }

    await assertNoLayoutIssues(page, 'arena', testInfo.project.name);

    const startWait = Date.now();
    while (Date.now() - startWait < 15000) {
      const podiumVisible = await page.getByTestId('game-over-podium').isVisible().catch(() => false);
      if (podiumVisible) break;

      // Handle mobile bottom-sheet accuse buttons OR desktop accuse buttons
      const sheetAccuse = page.locator('[data-testid^="sheet-accuse-"]:visible');
      const desktopAccuse = page.locator('[data-testid^="accuse-btn-"]:visible');
      if ((await sheetAccuse.count()) > 0) {
        await sheetAccuse.first().click();
      } else if ((await desktopAccuse.count()) > 0) {
        await desktopAccuse.first().click();
      }
      await page.waitForTimeout(200);
    }

    await expect(page.getByTestId('game-over-podium')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('podium-3-stage')).toBeVisible();
    await expect(page.locator('.podium-column.has-spotlight')).toBeVisible({ timeout: 4000 });
    await assertNoLayoutIssues(page, 'podium', testInfo.project.name);

    // Test Play Again returns same room to Lobby cleanly
    await page.getByTestId('play-again-btn').click();
    await expect(page.getByTestId('start-game-btn')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('two real browser sessions create and join the same room', async ({ browser }, testInfo) => {
    // Run the 2-session multiplayer check on one phone & one desktop project to avoid redundant matrix time
    if (testInfo.project.name !== 'phone-390' && testInfo.project.name !== 'laptop-1366') {
      test.skip();
    }

    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    try {
      await hostPage.goto('/');
      await hostPage.getByTestId('player-name-input').fill('HostVikram');
      await hostPage.getByTestId('max-players-range').fill('5');
      await hostPage.getByTestId('total-rounds-range').fill('1');
      await hostPage.getByTestId('submit-home-btn').click();

      const roomCodeEl = hostPage.getByTestId('active-room-code');
      await expect(roomCodeEl).toBeVisible();
      const roomCode = (await roomCodeEl.textContent())!.trim();

      await guestPage.goto('/');
      await guestPage.getByRole('tab', { name: /Join/i }).click();
      await guestPage.getByTestId('player-name-input').fill('GuestMeera');
      await guestPage.getByTestId('room-code-input').fill(roomCode);
      await guestPage.getByTestId('submit-home-btn').click();

      await expect(guestPage.getByTestId('active-room-code')).toHaveText(roomCode);
      await expect(hostPage.getByText('GuestMeera')).toBeVisible();
      await expect(hostPage.getByText('2 / 5')).toBeVisible();

      // Fill remaining seats with bots, start game, and verify mobile floating chat drawer works with zero scroll
      if (testInfo.project.name === 'phone-390') {
        await hostPage.getByTestId('fill-bots-btn').click();
        await expect(hostPage.getByTestId('start-game-btn')).toBeEnabled();
        await hostPage.getByTestId('start-game-btn').click();
        await expect(guestPage.getByTestId('toggle-chat-btn')).toBeVisible();
        await guestPage.getByTestId('toggle-chat-btn').click();
        await expect(guestPage.getByTestId('chat-floating-drawer')).toBeVisible();
        await guestPage.getByTestId('chat-floating-drawer').getByRole('button', { name: /Namaste/i }).click();
        await expect(
          hostPage.locator('.floating-chat-toast', { hasText: /Namaste everyone!/i })
        ).toBeVisible();
      }
    } finally {
      await hostContext.close();
      await guestContext.close();
    }
  });
});
