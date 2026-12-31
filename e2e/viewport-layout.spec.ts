import { expect, test, type Page } from '@playwright/test';

interface ViewportCase {
  name: string;
  width: number;
  height: number;
  expectedClass: 'phone' | 'tablet-portrait' | 'tablet-landscape' | 'desktop';
  expectedOrientation: 'portrait' | 'landscape';
  expectedFontPx: number;
  expectMultiColStandings: boolean;
  expectSetupFitsInViewport: boolean;
  expectScoreboardFitsInViewport: boolean;
}

const VIEWPORTS: ViewportCase[] = [
  {
    name: 'Compact Phone Portrait (375x667)',
    width: 375,
    height: 667,
    expectedClass: 'phone',
    expectedOrientation: 'portrait',
    expectedFontPx: 14,
    expectMultiColStandings: false,
    expectSetupFitsInViewport: false,
    expectScoreboardFitsInViewport: false,
  },
  {
    name: 'Phone Portrait (390x844)',
    width: 390,
    height: 844,
    expectedClass: 'phone',
    expectedOrientation: 'portrait',
    expectedFontPx: 15,
    expectMultiColStandings: false,
    expectSetupFitsInViewport: false,
    expectScoreboardFitsInViewport: false,
  },
  {
    name: 'Compact Tablet Portrait (600x960)',
    width: 600,
    height: 960,
    expectedClass: 'tablet-portrait',
    expectedOrientation: 'portrait',
    expectedFontPx: 14,
    expectMultiColStandings: true,
    expectSetupFitsInViewport: true,
    expectScoreboardFitsInViewport: true,
  },
  {
    name: 'iPad Portrait (768x1024)',
    width: 768,
    height: 1024,
    expectedClass: 'tablet-portrait',
    expectedOrientation: 'portrait',
    expectedFontPx: 14.5,
    expectMultiColStandings: true,
    expectSetupFitsInViewport: true,
    expectScoreboardFitsInViewport: true,
  },
  {
    name: 'iPad Air Portrait (820x1180)',
    width: 820,
    height: 1180,
    expectedClass: 'tablet-portrait',
    expectedOrientation: 'portrait',
    expectedFontPx: 15,
    expectMultiColStandings: true,
    expectSetupFitsInViewport: true,
    expectScoreboardFitsInViewport: true,
  },
  {
    name: 'iPad Landscape (1024x768)',
    width: 1024,
    height: 768,
    expectedClass: 'tablet-landscape',
    expectedOrientation: 'landscape',
    expectedFontPx: 14,
    expectMultiColStandings: true,
    expectSetupFitsInViewport: true,
    expectScoreboardFitsInViewport: true,
  },
  {
    name: 'Desktop (1440x900)',
    width: 1440,
    height: 900,
    expectedClass: 'desktop',
    expectedOrientation: 'landscape',
    expectedFontPx: 16,
    expectMultiColStandings: true,
    expectSetupFitsInViewport: true,
    expectScoreboardFitsInViewport: true,
  },
];

const SEEDED_STATE = {
  version: 1,
  roster: [
    { id: 'p1', name: 'Alex', color: '#0d9488', gamesPlayed: 3, lastPlayedAt: 400 },
    { id: 'p2', name: 'Sam', color: '#2563eb', gamesPlayed: 3, lastPlayedAt: 390 },
    { id: 'p3', name: 'Jordan', color: '#d97706', gamesPlayed: 2, lastPlayedAt: 380 },
    { id: 'p4', name: 'Casey', color: '#e11d48', gamesPlayed: 2, lastPlayedAt: 370 },
  ],
  selectedPlayerIds: ['p1', 'p2', 'p3', 'p4'],
  preferredTargetScore: 300,
  activeGame: null,
  history: [],
  theme: 'light',
  hasSeenWelcome: true,
};

const SEEDED_GAME_STATE = {
  ...SEEDED_STATE,
  activeGame: {
    id: 'game-1',
    targetScore: 300,
    startedAt: 1000,
    continuedPastTarget: false,
    finished: false,
    players: [
      { id: 'p1', name: 'Alex', color: '#0d9488', seatIndex: 0, startingScore: 0 },
      { id: 'p2', name: 'Sam', color: '#2563eb', seatIndex: 1, startingScore: 0 },
      { id: 'p3', name: 'Jordan', color: '#d97706', seatIndex: 2, startingScore: 0 },
      { id: 'p4', name: 'Casey', color: '#e11d48', seatIndex: 3, startingScore: 0 },
    ],
    rounds: [
      {
        id: 'r1',
        roundNumber: 1,
        scores: { p1: 0, p2: 35, p3: 65, p4: 20 },
        wentOutIds: ['p1'],
        createdAt: 1001,
      },
      {
        id: 'r2',
        roundNumber: 2,
        scores: { p1: 45, p2: 0, p3: 50, p4: 15 },
        wentOutIds: ['p2'],
        createdAt: 1002,
      },
      {
        id: 'r3',
        roundNumber: 3,
        scores: { p1: 20, p2: 55, p3: 0, p4: 80 },
        wentOutIds: ['p3'],
        createdAt: 1003,
      },
    ],
  },
};

async function seedStorage(page: Page, state: Record<string, unknown> | null) {
  await page.addInitScript((payload) => {
    window.localStorage.clear();
    if (payload) {
      window.localStorage.setItem('swoop_scorekeeper_v1', JSON.stringify(payload));
    }
  }, state);
}

async function assertNoHorizontalOverflow(page: Page, viewportWidth: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(viewportWidth);
}

for (const vp of VIEWPORTS) {
  test.describe(`Viewport: ${vp.name}`, () => {
    test('detects viewport class, applies adaptive root scale, and fits Welcome modal', async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedStorage(page, null);
      await page.goto('/');

      const meta = await page.evaluate(() => ({
        viewportClass: document.documentElement.dataset.viewportClass,
        orientation: document.documentElement.dataset.orientation,
        fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      }));

      expect(meta.viewportClass).toBe(vp.expectedClass);
      expect(meta.orientation).toBe(vp.expectedOrientation);
      expect(meta.fontSize).toBeCloseTo(vp.expectedFontPx, 1);

      // Welcome modal should fit strictly within viewport bounds (after entrance animation)
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect
        .poll(async () => {
          const box = await dialog.locator('> div').boundingBox();
          return box
            ? box.x >= 0 &&
                box.y >= 0 &&
                box.x + box.width <= vp.width + 1 &&
                box.y + box.height <= vp.height + 1
            : false;
        })
        .toBe(true);

      await assertNoHorizontalOverflow(page, vp.width);
    });

    test('Setup screen fits cleanly with no horizontal overflow', async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedStorage(page, SEEDED_STATE);
      await page.goto('/');

      await expect(page.getByText('Saved Roster (4)')).toBeVisible();
      const startBtn = page.getByRole('button', { name: /Start(?: Game)? \(4\)/ });
      await expect(startBtn).toBeVisible();
      const startBox = await startBtn.boundingBox();
      expect(startBox).not.toBeNull();
      expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(80);
      expect(startBox!.x + startBox!.width).toBeLessThanOrEqual(vp.width + 1);

      await assertNoHorizontalOverflow(page, vp.width);

      if (vp.expectSetupFitsInViewport) {
        const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        expect(scrollHeight).toBeLessThanOrEqual(vp.height + 2);
      }
    });

    test('Scoreboard and inline score entry fit cleanly', async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedStorage(page, SEEDED_GAME_STATE);
      await page.goto('/');

      await expect(page.getByText('After Round 3')).toBeVisible();
      const saveBtn = page.getByRole('button', { name: 'Save Scores' });
      await expect(saveBtn).toBeVisible();
      await expect(saveBtn).toBeDisabled();
      const saveBox = await saveBtn.boundingBox();
      expect(saveBox).not.toBeNull();
      expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(80);
      expect(saveBox!.x + saveBox!.width).toBeLessThanOrEqual(vp.width + 1);

      await assertNoHorizontalOverflow(page, vp.width);

      // Verify standings grid columns match expected tablet/desktop vs phone layout
      const standingsCards = page.locator('section[aria-label="Running Tally"] > div > div');
      expect(await standingsCards.count()).toBe(4);
      const box0 = await standingsCards.nth(0).boundingBox();
      const box1 = await standingsCards.nth(1).boundingBox();
      expect(box0).not.toBeNull();
      expect(box1).not.toBeNull();

      if (vp.expectMultiColStandings) {
        expect(Math.abs(box0!.y - box1!.y)).toBeLessThanOrEqual(2);
      } else {
        expect(box1!.y).toBeGreaterThan(box0!.y + 10);
      }

      // Standings and Round History stay stacked vertically across all viewports
      const standingsSecBox = await page.locator('section[aria-label="Running Tally"]').boundingBox();
      const historySecBox = await page.locator('section[aria-label="Round History"]').boundingBox();
      expect(standingsSecBox).not.toBeNull();
      expect(historySecBox).not.toBeNull();
      expect(historySecBox!.y).toBeGreaterThanOrEqual(standingsSecBox!.y + standingsSecBox!.height - 1);

      if (vp.expectScoreboardFitsInViewport) {
        const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        expect(scrollHeight).toBeLessThanOrEqual(vp.height + 2);
      }

      // Tap a player card directly (no mode switch needed) to open Quickpick and verify clamping
      await page.getByRole('button', { name: 'Enter score for Alex' }).click();
      const popup = page.locator('.swoop-qp.time-grid-popup').first();
      await expect(popup).toBeVisible();
      const popupBox = await popup.boundingBox();
      expect(popupBox).not.toBeNull();
      expect(popupBox!.x).toBeGreaterThanOrEqual(0);
      expect(popupBox!.y).toBeGreaterThanOrEqual(0);
      expect(popupBox!.x + popupBox!.width).toBeLessThanOrEqual(vp.width + 1);
      expect(popupBox!.y + popupBox!.height).toBeLessThanOrEqual(vp.height + 1);

      // Select a score and verify player card updates inline and Cancel appears
      await popup.getByRole('option', { name: 'Select 25', exact: true }).click();
      await expect(popup).toBeHidden();
      await expect(page.getByRole('heading', { name: 'Round 4 Scores' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Enter score for Alex' })).toContainText('+25');
      await expect(page.getByRole('button', { name: 'Enter score for Alex' })).toContainText('90');

      await assertNoHorizontalOverflow(page, vp.width);
    });
  });
}

test('keeps root scale stable when tablet browser chrome changes height during scroll', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 920 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  const initial = await page.evaluate(() => ({
    cls: document.documentElement.dataset.viewportClass,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  expect(initial).toEqual({ cls: 'tablet-portrait', fontSize: 14.5 });

  // Simulate tablet browser address bar collapsing during scroll down (+104px height, same width)
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(80);
  const afterCollapse = await page.evaluate(() => ({
    cls: document.documentElement.dataset.viewportClass,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  expect(afterCollapse).toEqual(initial);

  // Simulate tablet browser address bar reappearing during scroll up (-124px height, same width)
  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(80);
  const afterExpand = await page.evaluate(() => ({
    cls: document.documentElement.dataset.viewportClass,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  expect(afterExpand).toEqual(initial);
});

test('resets current game on Setup screen without clearing saved or selected players', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  // Navigate back from active game to the Setup (first) screen
  await page.getByRole('button', { name: 'Back to setup' }).click();
  await expect(page.getByText(/Game in Progress · Round 4/)).toBeVisible();

  // Trigger Reset (with rounds scored, shows confirmation)
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByText(/Reset this game and start anew/)).toBeVisible();
  await page.getByRole('button', { name: 'Reset Game' }).click();

  // Active game card disappears, but all 4 players remain saved and selected
  await expect(page.getByText(/Game in Progress/)).toBeHidden();
  await expect(page.getByText('Saved Roster (4)')).toBeVisible();
  await expect(page.getByRole('button', { name: /Start(?: Game)? \(4\)/ })).toBeEnabled();
});

test('dynamically adapts root scale and layout on orientation / resize change', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  const portraitMeta = await page.evaluate(() => ({
    cls: document.documentElement.dataset.viewportClass,
    orient: document.documentElement.dataset.orientation,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  expect(portraitMeta).toEqual({ cls: 'tablet-portrait', orient: 'portrait', fontSize: 14.5 });

  // Rotate to landscape
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect
    .poll(async () =>
      page.evaluate(() => ({
        cls: document.documentElement.dataset.viewportClass,
        orient: document.documentElement.dataset.orientation,
        fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      }))
    )
    .toEqual({ cls: 'tablet-landscape', orient: 'landscape', fontSize: 14 });
});

test('applies saved dark theme immediately on load and aligns landscape breakpoints', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await seedStorage(page, { ...SEEDED_STATE, theme: 'dark' });
  await page.goto('/');

  const meta = await page.evaluate(() => ({
    hasDark: document.documentElement.classList.contains('dark'),
    cls: document.documentElement.dataset.viewportClass,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  expect(meta).toEqual({ hasDark: true, cls: 'tablet-landscape', fontSize: 13 });
});

test('inline score entry updates totals live, assumes last remaining player as winner, and saves round', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  const saveBtn = page.getByRole('button', { name: 'Save Scores' });
  await expect(saveBtn).toBeDisabled();

  // Enter scores directly for 3 of 4 players (leaving Jordan blank)
  await page.getByRole('button', { name: 'Enter score for Alex' }).click();
  await page.getByRole('option', { name: 'Select 20', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Enter score for Alex' })).toContainText('85');
  await expect(saveBtn).toBeDisabled();

  await page.getByRole('button', { name: 'Enter score for Sam' }).click();
  await page.getByRole('option', { name: 'Select 35', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Enter score for Sam' })).toContainText('125');
  await expect(saveBtn).toBeDisabled();

  await page.getByRole('button', { name: 'Enter score for Casey' }).click();
  await page.getByRole('option', { name: 'Select 15', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Enter score for Casey' })).toContainText('130');

  // Jordan is the only player left and is automatically assumed to be the winner (0 ★)
  await expect(page.getByRole('status')).toContainText('Jordan assumed winner (0 ★)');
  const jordanCard = page.getByRole('button', { name: 'Enter score for Jordan' });
  await expect(jordanCard).toContainText('Assumed winner');
  await expect(jordanCard).toContainText('0 ★');
  await expect(saveBtn).toBeEnabled();

  // Save Scores commits Round 4 and resets Save Scores to disabled until next round drafts
  await saveBtn.click();
  await expect(page.getByText('After Round 4')).toBeVisible();
  await expect(saveBtn).toBeDisabled();

  const round4Row = page.locator('section[aria-label="Round History"] tbody tr').nth(3);
  await expect(round4Row).toContainText('4');
  await expect(round4Row).toContainText('20');
  await expect(round4Row).toContainText('35');
  await expect(round4Row).toContainText('0 ★');
  await expect(round4Row).toContainText('15');
});

test('inline score entry switches smoothly between players, guards explicit 0, and supports cancel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  const saveBtn = page.getByRole('button', { name: 'Save Scores' });

  // Open Alex then click directly on Sam to switch active player
  await page.getByRole('button', { name: 'Enter score for Alex' }).click();
  await expect(page.locator('.swoop-qp.time-grid-popup')).toBeVisible();
  await page.getByRole('button', { name: 'Enter score for Sam' }).click();
  await expect(page.locator('.swoop-qp.time-grid-popup')).toBeVisible();
  await page.getByRole('option', { name: 'Select 0', exact: true }).click();

  // Enter Alex and Jordan, leaving Casey blank: because Sam already has 0, Casey is NOT assumed winner
  await page.getByRole('button', { name: 'Enter score for Alex' }).click();
  await page.getByRole('option', { name: 'Select 30', exact: true }).click();
  await page.getByRole('button', { name: 'Enter score for Jordan' }).click();
  await page.getByRole('option', { name: 'Select 25', exact: true }).click();
  await expect(saveBtn).toBeDisabled();

  // Enter Casey's score -> Save Scores becomes enabled
  await page.getByRole('button', { name: 'Enter score for Casey' }).click();
  await page.getByRole('option', { name: 'Select 40', exact: true }).click();
  await expect(saveBtn).toBeEnabled();

  // Cancel discards drafts and returns to clean scoreboard
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('After Round 3')).toBeVisible();
  await expect(saveBtn).toBeDisabled();
});

test('shows prominent winner dialog alongside 10s confetti and resets scores on Start a new game Yes', async ({
  page,
}) => {
  await page.clock.install();
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, SEEDED_GAME_STATE);
  await page.goto('/');

  // Enter Round 4 where Casey busts past 300 (115 + 200 = 315) and Alex is assumed winner (65)
  await page.getByRole('button', { name: 'Enter score for Sam' }).click();
  await page.getByRole('option', { name: 'Select 20', exact: true }).click();
  await page.getByRole('button', { name: 'Enter score for Jordan' }).click();
  await page.getByRole('option', { name: 'Select 30', exact: true }).click();
  await page.getByRole('button', { name: 'Enter score for Casey' }).click();
  await page.getByRole('option', { name: 'Select 200', exact: true }).click();

  await page.getByRole('button', { name: 'Save Scores' }).click();

  // Prominent winner dialog and confetti appear together immediately
  const dialog = page.getByRole('dialog', { name: 'Alex Wins!' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Start a new game?');
  await expect(dialog).toContainText('65 pts · 4 rounds');
  await expect(page.getByTestId('confetti-canvas')).toBeVisible();
  await assertNoHorizontalOverflow(page, 768);

  // Confetti stays active at 5s and clears after 10s while dialog remains ready
  await page.clock.runFor(5000);
  await expect(page.getByTestId('confetti-canvas')).toBeVisible();
  await page.clock.runFor(6000);
  await expect(page.getByTestId('confetti-canvas')).toBeHidden();
  await expect(dialog).toBeVisible();

  // Clicking Yes resets to the original players with all scores zeroed out
  await dialog.getByRole('button', { name: 'Yes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: 'New Game' })).toBeVisible();
  await expect(page.getByText('Ready for Round 1')).toBeVisible();

  const cards = page.locator('section[aria-label="Running Tally"] > div > div');
  expect(await cards.count()).toBe(4);
  for (const name of ['Alex', 'Sam', 'Jordan', 'Casey']) {
    const card = cards.filter({ hasText: name });
    await expect(card).toContainText('0');
  }
});
