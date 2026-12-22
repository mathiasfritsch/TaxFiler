import { test, expect, Page } from '@playwright/test';

async function mockApi(page: Page) {
  let synced = false;
  await page.route('**/api/**', route => {
    const url = route.request().url().toLowerCase();
    if (url.includes('/syncfiles/')) {
      synced = true;
      return route.fulfill({ status: 200 });
    }
    if (url.includes('/getdocuments')) {
      return route.fulfill({
        json: synced ? [{ id: 1, name: 'Neu_aus_Drive.pdf', parsed: false, unconnected: true, transactionIds: [] }] : [],
      });
    }
    return route.fulfill({ json: [] });
  });
}

const sync = (page: Page) =>
  page.locator('helix-nav-rail').getByText('Google Drive synchronisieren').click();

test('sync result is a separate notification that links to the documents', async ({ page }, testInfo) => {
  await mockApi(page);
  await page.goto('/transactions/2026-01');
  await sync(page);

  const notification = page.locator('[data-id="notification-sync"]');
  await expect(notification).toContainText('Google Drive synchronisiert');
  await expect(page.locator('helix-nav-rail')).not.toContainText('Google Drive synchronisiert');
  await testInfo.attach('notification', { body: await page.screenshot(), contentType: 'image/png' });

  // The user stays on the page until following the link.
  await expect(page).toHaveURL(/\/transactions\/2026-01$/);
  await notification.getByRole('link', { name: 'Dokumente anzeigen' }).click();
  await expect(page).toHaveURL(/\/documents\/2026-01$/);
  await expect(page.locator('ag-grid-angular')).toContainText('Neu_aus_Drive.pdf');
});

test('open documents list refreshes after sync and the notification can be dismissed', async ({ page }) => {
  await mockApi(page);
  await page.goto('/documents/2026-01');
  await sync(page);

  await expect(page.locator('ag-grid-angular')).toContainText('Neu_aus_Drive.pdf');
  const notification = page.locator('[data-id="notification-sync"]');
  await notification.getByRole('button', { name: 'Benachrichtigung schließen' }).click();
  await expect(notification).toHaveCount(0);

  // A later run notifies again.
  await sync(page);
  await expect(notification).toBeVisible();
});
