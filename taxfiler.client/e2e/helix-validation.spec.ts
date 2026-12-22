import { test, expect } from '@playwright/test';

const mockTransactions = [
  {
    id: 1,
    netAmount: 1000.0,
    grossAmount: 1190.0,
    senderReceiver: 'Müller GmbH & Co. KG',
    transactionNote: 'Rechnung R-2026-001 - Beratungsleistungen',
    accountName: 'Geschäftskonto Sparkasse',
    documentNames: ['Rechnung_Müller_R-2026-001.pdf'],
    taxAmount: 190.0,
    isTaxMismatch: false,
    transactionDateTime: '2026-01-15T09:30:00',
    isSalesTaxRelevant: true,
    isIncomeTaxRelevant: true,
    accountId: 1,
  },
  {
    id: 2,
    netAmount: 250.5,
    grossAmount: 298.1,
    senderReceiver: 'Büroausstattung Schmidt',
    transactionNote: 'Büromaterial - Bestellung BS-456',
    accountName: 'Geschäftskonto Sparkasse',
    documentNames: [],
    taxAmount: 47.6,
    isTaxMismatch: true,
    transactionDateTime: '2026-01-12T14:22:00',
    isSalesTaxRelevant: true,
    isIncomeTaxRelevant: true,
    accountId: 1,
  },
];

test('Helix shell renders and the transactions grid loads mocked data', async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.route('**/api/transactions/gettransactions*', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockTransactions),
    })
  );

  await page.goto('/transactions/2026-01');

  // 1. The Helix application shell boots (nav rail + topbar + router outlet).
  await expect(page.locator('helix-app-layout')).toBeVisible({ timeout: 30_000 });
  const navRail = page.locator('helix-nav-rail');
  await expect(navRail).toBeVisible();
  await expect(page.locator('helix-topbar')).toBeVisible();
  await expect(navRail.locator('img[src="assets/images/tax-filer.png"]')).toBeVisible();

  // 2. The nav rail renders the configured menu (these labels exist only in the rail).
  await expect(navRail).toContainText('Transaktionen');
  await expect(navRail).toContainText('Dokumente');
  await expect(navRail).toContainText('Konten');
  await expect(navRail).not.toContainText('Migrationen');

  // 3. The AG Grid (Helix theme) renders the transactions page and its data.
  const grid = page.locator('[data-id="transactions-grid"]');
  await expect(grid).toBeVisible();
  await expect(grid).toContainText('Müller GmbH & Co. KG');
  await expect(grid).toContainText('Büroausstattung Schmidt');

  // 4. The global month selector is in the topbar.
  await expect(page.locator('[data-id="month-selector-input"]')).toBeVisible();
  await expect(page.locator('[data-id="nav-previous-month"]')).toBeVisible();
  await expect(page.locator('[data-id="nav-next-month"]')).toBeVisible();

  // 5. Global actions live under the navigation in the sidebar.
  await expect(navRail).toContainText('Aktionen');
  await expect(navRail).toContainText('Dokumente automatisch zuordnen');
  await expect(navRail).toContainText('Report herunterladen');
  await expect(navRail).toContainText('Transaktionen hochladen');
  await expect(navRail).toContainText('Alle Dokumente parsen');
  await expect(navRail).toContainText('Google Drive synchronisieren');

  // Evidence screenshot.
  await page.screenshot({ path: 'helix-validation.png', fullPage: true });
  await testInfo.attach('helix-shell-rendered', {
    path: 'helix-validation.png',
    contentType: 'image/png',
  });

  // No uncaught runtime errors are allowed.
  expect(pageErrors, 'Uncaught page errors:\n' + pageErrors.join('\n')).toEqual([]);
  expect(consoleErrors, 'Console errors:\n' + consoleErrors.join('\n')).toEqual([]);
});
