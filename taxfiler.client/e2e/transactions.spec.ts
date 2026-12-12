import { test, expect } from '@playwright/test';

test.describe('Transactions Page', () => {
  const testYearMonth = '2026-01';
  const transactionsUrl = `/transactions/${testYearMonth}`;

  // Mock transaction data
  const mockTransactions = [
    {
      id: 1,
      netAmount: 1000.00,
      grossAmount: 1190.00,
      senderReceiver: "Müller GmbH & Co. KG",
      transactionNote: "Rechnung R-2026-001 - Beratungsleistungen",
      accountName: "Geschäftskonto Sparkasse",
      documentName: "Rechnung_Müller_R-2026-001.pdf",
      taxAmount: 190.00,
      transactionDateTime: "2026-01-15T09:30:00",
      isOutgoing: false,
      isSalesTaxRelevant: true,
      isIncomeTaxRelevant: true,
      documentId: 101,
      accountId: 1
    },
    {
      id: 2,
      netAmount: 250.50,
      grossAmount: 298.10,
      senderReceiver: "Büroausstattung Schmidt",
      transactionNote: "Büromaterial - Bestellung BS-456",
      accountName: "Geschäftskonto Sparkasse",
      documentName: "Beleg_Schmidt_BS-456.pdf",
      taxAmount: 47.60,
      transactionDateTime: "2026-01-12T14:22:00",
      isOutgoing: false,
      isSalesTaxRelevant: true,
      isIncomeTaxRelevant: true,
      documentId: 102,
      accountId: 1
    },
    {
      id: 3,
      netAmount: -75.00,
      grossAmount: -89.25,
      senderReceiver: "Tankstelle Aral",
      transactionNote: "Kraftstoff - Geschäftsfahrt München",
      accountName: "Geschäftskonto Sparkasse",
      documentName: null,
      taxAmount: -14.25,
      transactionDateTime: "2026-01-10T16:45:00",
      isOutgoing: true,
      isSalesTaxRelevant: true,
      isIncomeTaxRelevant: true,
      documentId: null,
      accountId: 1
    }
  ];

  test.beforeEach(async ({ page }) => {
    // Mock the API response with test data
    await page.route('**/api/transactions/gettransactions*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockTransactions)
      });
    });

    // Navigate to the transactions page
    await page.goto(transactionsUrl);
  });

  test('should use the transaction outgoing state for tax amount color', async ({ page }) => {
    await expect(page.locator('[data-id="transactions-grid"]')).toBeVisible();

    // Switch to full view so individual amount columns (netAmount, grossAmount, taxAmount) are visible
    await page.locator('[data-id="toggle-view-button"]').click();

    for (const sender of ["Müller GmbH & Co. KG", "Büroausstattung Schmidt", "Tankstelle Aral"]) {
      const row = page.locator('[role="row"]').filter({ hasText: sender });
      const colors = await Promise.all(
        ['netAmount', 'grossAmount', 'taxAmount'].map(async column => {
          const cell = row.locator(`[col-id="${column}"]`);
          await expect(cell).toBeVisible();
          return cell.evaluate(element => getComputedStyle(element).color);
        })
      );

      expect(new Set(colors).size).toBe(1);
    }
  });

  test('should display correct number of transactions from test data', async ({ page }, testInfo) => {
    // Wait for the grid to load
    await expect(page.locator('[data-id="transactions-grid"]')).toBeVisible();

    // Take a screenshot after the page loads and attach to report
    const pageScreenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach('Transactions Page Loaded', {
      body: pageScreenshot,
      contentType: 'image/png'
    });

    // Count the actual number of transactions in our mock data
    const testDataCount = mockTransactions.length;

    // Verify grid shows exactly that many data rows (plus header)
    const gridRows = page.locator('[data-id="transactions-grid"] [role="row"]');
    await expect(gridRows).toHaveCount(testDataCount + 1); // +1 for header row

    // Verify specific transaction data is displayed
    await expect(page.locator('text=Müller GmbH & Co. KG')).toBeVisible();
    await expect(page.locator('text=Büroausstattung Schmidt')).toBeVisible();
    await expect(page.locator('text=Tankstelle Aral')).toBeVisible();

    // Take a screenshot showing the populated grid and attach to report
    const gridScreenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach('Grid Populated with Data', {
      body: gridScreenshot,
      contentType: 'image/png'
    });

    // Check that Edit and Delete buttons match transaction count
    const editButtons = page.locator('[data-id="button-edit"]');
    const deleteButtons = page.locator('[data-id="button-delete"]');

    await expect(editButtons).toHaveCount(testDataCount);
    await expect(deleteButtons).toHaveCount(testDataCount);

    // Helix app shell renders (nav rail + topbar + content panel)
    await expect(page.locator('helix-app-layout')).toBeVisible();

    // Global month selector in the topbar
    await expect(page.locator('[data-id="month-selector-input"]')).toBeVisible();
    await expect(page.locator('[data-id="nav-previous-month"]')).toBeVisible();
    await expect(page.locator('[data-id="nav-next-month"]')).toBeVisible();

    // Global actions under the navigation in the sidebar
    const navRail = page.locator('helix-nav-rail');
    await expect(navRail).toContainText('Aktionen');
    await expect(navRail).toContainText('Dokumente automatisch zuordnen');
    await expect(navRail).toContainText('Report herunterladen');
    await expect(navRail).toContainText('Transaktionen hochladen');

    // Take a final screenshot for the report and attach
    const finalScreenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach('Final Validation Complete', {
      body: finalScreenshot,
      contentType: 'image/png'
    });

    // Log for debugging
    console.log(`Expected transactions: ${testDataCount}, Mock data length: ${mockTransactions.length}`);
  });
});
