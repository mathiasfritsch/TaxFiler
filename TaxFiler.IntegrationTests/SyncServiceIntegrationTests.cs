using TaxFiler.DB.Model;
using TaxFiler.IntegrationTests.Infrastructure;
using TaxFiler.Service;

namespace TaxFiler.IntegrationTests;

[TestFixture]
[Category("Integration")]
public class SyncServiceIntegrationTests : IntegrationTestBase
{
    [Test]
    public async Task SyncFilesAsync_CreatesDocuments_FromGoogleDrive()
    {
        using var drive = new GoogleDriveWireMock();
        drive.StubYearFolder("2025", "folder-2025");
        drive.StubMonthFolder("folder-2025", "11", "folder-2025-11");
        drive.StubMonthFiles(
            "folder-2025-11",
            ("drive-file-1001", "rechnung-bueromaterial.pdf"),
            ("drive-file-1002", "rechnung-software.pdf"));

        var service = new SyncService(Context, new GoogleDriveService(drive.Factory));

        await service.SyncFilesAsync(new DateOnly(2025, 11, 1));

        var documents = Context.Documents.OrderBy(d => d.Name).ToList();
        Assert.Multiple(() =>
        {
            Assert.That(documents, Has.Count.EqualTo(2));
            Assert.That(documents.Select(d => d.ExternalRef),
                Is.EquivalentTo(new[] { "drive-file-1001", "drive-file-1002" }));
            Assert.That(documents.All(d => d.InvoiceDateFromFolder == new DateOnly(2025, 11, 1)), Is.True);
            Assert.That(documents.All(d => !d.Orphaned), Is.True);
            Assert.That(documents.Select(d => d.Name),
                Is.EquivalentTo(new[] { "rechnung-bueromaterial.pdf", "rechnung-software.pdf" }));
        });
    }

    [Test]
    public async Task SyncFilesAsync_MarksDocumentsMissingFromDrive_AsOrphaned()
    {
        using var drive = new GoogleDriveWireMock();
        drive.StubYearFolder("2025", "folder-2025");
        drive.StubMonthFolder("folder-2025", "11", "folder-2025-11");
        drive.StubMonthFiles("folder-2025-11", ("drive-file-1001", "rechnung-bueromaterial.pdf"));

        Context.Documents.Add(new Document
        {
            Name = "entferntes-dokument.pdf",
            ExternalRef = "drive-file-removed",
            Orphaned = false,
            InvoiceDateFromFolder = new DateOnly(2025, 11, 1)
        });
        await Context.SaveChangesAsync();

        var service = new SyncService(Context, new GoogleDriveService(drive.Factory));

        await service.SyncFilesAsync(new DateOnly(2025, 11, 1));

        var removed = Context.Documents.Single(d => d.ExternalRef == "drive-file-removed");
        var added = Context.Documents.Single(d => d.ExternalRef == "drive-file-1001");
        Assert.Multiple(() =>
        {
            Assert.That(removed.Orphaned, Is.True);
            Assert.That(added.Orphaned, Is.False);
        });
    }
}
