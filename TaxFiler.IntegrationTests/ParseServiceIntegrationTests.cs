using TaxFiler.DB.Model;
using TaxFiler.IntegrationTests.Infrastructure;
using TaxFiler.Service;
using TaxFiler.Service.LlamaIndex;

namespace TaxFiler.IntegrationTests;

[TestFixture]
[Category("Integration")]
public class ParseServiceIntegrationTests : IntegrationTestBase
{
    [Test]
    public async Task ParseFilesAsync_PopulatesDocumentFields_FromLlamaIndex()
    {
        using var drive = new GoogleDriveWireMock();
        drive.StubFileDownload("drive-file-1", new byte[] { 0x25, 0x50, 0x44, 0x46 }); // "%PDF"

        using var llama = new LlamaIndexWireMock();
        llama.StubSuccessfulExtraction(invoice: new InvoiceResult
        {
            InvoiceNumber = "RE-9999",
            InvoiceDate = "05.11.2025",
            Total = 238.00m,
            SubTotal = 200.00m,
            TaxAmount = 38.00m,
            TaxRate = 19m,
            Skonto = null,
            Merchant = new MerchantInfo { Name = "Muster Lieferant GmbH" }
        });

        Context.Documents.Add(new Document
        {
            Name = "rechnung.pdf",
            ExternalRef = "drive-file-1",
            Orphaned = false,
            Parsed = false,
            InvoiceDateFromFolder = new DateOnly(2025, 11, 1)
        });
        await Context.SaveChangesAsync();
        var documentId = Context.Documents.Single().Id;

        var parseService = new ParseService(
            new GoogleDriveService(drive.Factory),
            Context,
            llama.CreateService());

        var result = await parseService.ParseFilesAsync(documentId);

        Assert.That(result.IsSuccess, Is.True);
        var document = Context.Documents.Single(d => d.Id == documentId);
        Assert.Multiple(() =>
        {
            Assert.That(document.Parsed, Is.True);
            Assert.That(document.InvoiceNumber, Is.EqualTo("RE-9999"));
            Assert.That(document.InvoiceDate, Is.EqualTo(new DateOnly(2025, 11, 5)));
            Assert.That(document.Total, Is.EqualTo(238.00m));
            Assert.That(document.SubTotal, Is.EqualTo(200.00m));
            Assert.That(document.TaxAmount, Is.EqualTo(38.00m));
            Assert.That(document.TaxRate, Is.EqualTo(19m));
            Assert.That(document.VendorName, Is.EqualTo("Muster Lieferant GmbH"));
        });
    }

    [Test]
    public async Task ParseFilesAsync_ForMonth_ParsesOnlyUnparsedDocumentsInMonth()
    {
        using var drive = new GoogleDriveWireMock();
        drive.StubFileDownload("drive-file-1", [0x25, 0x50, 0x44, 0x46]);
        drive.StubFileDownload("drive-file-2", [0x25, 0x50, 0x44, 0x46]);

        using var llama = new LlamaIndexWireMock();
        llama.StubSuccessfulExtraction(fileId: "uploaded-file-1", jobId: "job-1", runId: "run-1");

        Context.Documents.AddRange(
            new Document
            {
                Name = "a.pdf",
                ExternalRef = "drive-file-1",
                Orphaned = false,
                Parsed = false,
                InvoiceDateFromFolder = new DateOnly(2025, 11, 1)
            },
            new Document
            {
                Name = "b.pdf",
                ExternalRef = "drive-file-2",
                Orphaned = false,
                Parsed = false,
                InvoiceDateFromFolder = new DateOnly(2025, 11, 1)
            },
            new Document
            {
                Name = "c.pdf",
                ExternalRef = "drive-file-3",
                Orphaned = false,
                Parsed = false,
                InvoiceDateFromFolder = new DateOnly(2025, 12, 1)
            });
        await Context.SaveChangesAsync();

        var parseService = new ParseService(
            new GoogleDriveService(drive.Factory),
            Context,
            llama.CreateService());

        var result = await parseService.ParseFilesAsync(new DateOnly(2025, 11, 1));

        Assert.That(result.IsSuccess, Is.True);
        Assert.That(result.Value, Is.EqualTo(2));
        Assert.That(Context.Documents.Count(d => d.Parsed), Is.EqualTo(2));
        Assert.That(Context.Documents.Single(d => d.Name == "c.pdf").Parsed, Is.False);
    }
}
