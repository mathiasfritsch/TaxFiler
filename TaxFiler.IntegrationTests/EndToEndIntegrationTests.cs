using Microsoft.EntityFrameworkCore;
using TaxFiler.DB.Model;
using TaxFiler.IntegrationTests.Infrastructure;
using TaxFiler.Service;
using TaxFiler.Service.LlamaIndex;

namespace TaxFiler.IntegrationTests;

/// <summary>
/// Full end-to-end flow against real PostgreSQL: sync a document from the
/// (mocked) Google Drive, parse it through the (mocked) LlamaIndex API, and
/// auto-assign it to a transaction via the matching engine.
/// </summary>
[TestFixture]
[Category("Integration")]
public class EndToEndIntegrationTests : IntegrationTestBase
{
    [Test]
    public async Task SyncParseAndAutoAssign_DocumentFlowsThroughToTransaction()
    {
        using var drive = new GoogleDriveWireMock();
        drive.StubYearFolder("2025", "folder-2025");
        drive.StubMonthFolder("folder-2025", "11", "folder-2025-11");
        drive.StubMonthFiles("folder-2025-11", ("drive-file-e2e", "rechnung-e2e.pdf"));
        drive.StubFileDownload("drive-file-e2e", [0x25, 0x50, 0x44, 0x46]);

        using var llama = new LlamaIndexWireMock();
        llama.StubSuccessfulExtraction(invoice: new InvoiceResult
        {
            InvoiceNumber = "RE-E2E-1",
            InvoiceDate = "10.11.2025",
            Total = 238.00m,
            SubTotal = 200.00m,
            TaxAmount = 38.00m,
            TaxRate = 19m,
            Skonto = null,
            Merchant = new MerchantInfo { Name = "Endkunde E2E GmbH" }
        });

        var googleDriveService = new GoogleDriveService(drive.Factory);
        var llamaIndexService = llama.CreateService();

        // 1. Sync the document from Google Drive.
        var syncService = new SyncService(Context, googleDriveService);
        await syncService.SyncFilesAsync(new DateOnly(2025, 11, 1));

        var document = Context.Documents.Single();
        Assert.That(document.Parsed, Is.False);

        // 2. Parse it through LlamaIndex.
        var parseService = new ParseService(googleDriveService, Context, llamaIndexService);
        var parseResult = await parseService.ParseFilesAsync(new DateOnly(2025, 11, 1));

        Assert.That(parseResult.IsSuccess, Is.True);
        Assert.That(parseResult.Value, Is.EqualTo(1));

        await Context.Entry(document).ReloadAsync();
        Assert.Multiple(() =>
        {
            Assert.That(document.Parsed, Is.True);
            Assert.That(document.Total, Is.EqualTo(238.00m));
            Assert.That(document.VendorName, Is.EqualTo("Endkunde E2E GmbH"));
        });

        // 3. Add a matching transaction and auto-assign the document.
        var account = new Account { Name = "Geschäftskonto" };
        Context.Accounts.Add(account);
        await Context.SaveChangesAsync();

        Context.Transactions.Add(new Transaction
        {
            AccountId = account.Id,
            GrossAmount = 238.00m,
            Counterparty = "Endkunde E2E GmbH",
            TransactionReference = "",
            TransactionDateTime = DateTime.SpecifyKind(new DateTime(2025, 11, 10, 8, 0, 0), DateTimeKind.Utc),
            TransactionNote = "Rechnung RE-E2E-1",
            IsOutgoing = true,
            TaxMonth = 11,
            TaxYear = 2025,
            SenderReceiver = "Endkunde E2E GmbH"
        });
        await Context.SaveChangesAsync();

        var transactionService = new TransactionService(
            Context,
            new DocumentMatchingService(Context, new MatchingConfiguration(), new AmountMatcher(),
                new DateMatcher(), new VendorMatcher(), new ReferenceMatcher()));

        var assignResult = await transactionService.AutoAssignDocumentsAsync(new DateOnly(2025, 11, 1));

        Assert.Multiple(() =>
        {
            Assert.That(assignResult.AssignedCount, Is.EqualTo(1));
            Assert.That(Context.TransactionDocuments.Count(), Is.EqualTo(1));
        });
    }
}
