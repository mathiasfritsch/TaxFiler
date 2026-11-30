using NSubstitute;
using TaxFiler.DB.Model;
using TaxFiler.Service.LlamaIndex;

namespace TaxFiler.Service.Test;

[TestFixture]
public class ParseServiceTests
{
    private TestTaxFilerContext _context = null!;
    private IGoogleDriveService _googleDriveService = null!;
    private ILlamaIndexService _llamaIndexService = null!;
    private ParseService _service = null!;

    [SetUp]
    public void SetUp()
    {
        _context = new TestTaxFilerContext();
        _googleDriveService = Substitute.For<IGoogleDriveService>();
        _llamaIndexService = Substitute.For<ILlamaIndexService>();
        _service = new ParseService(_googleDriveService, _context, _llamaIndexService);

        _googleDriveService.DownloadFileAsync(Arg.Any<string>()).Returns([1, 2, 3]);
        _llamaIndexService.UploadFileAndCreateJobAsync(Arg.Any<byte[]>(), Arg.Any<string>())
            .Returns(new LlamaIndexJobResultResponse
            {
                run_id = "test-run",
                data = new InvoiceResult
                {
                    InvoiceNumber = "INV-1",
                    InvoiceDate = "30.11.2026",
                },
            });
    }

    [TearDown]
    public void TearDown()
    {
        _context.Dispose();
    }

    [Test]
    public async Task ParseFilesAsync_ForMonth_ParsesOnlyUnparsedDocumentsInMonth()
    {
        var month = new DateOnly(2026, 11, 1);
        _context.Documents.AddRange(
            CreateDocument("first.pdf", "first", false, month),
            CreateDocument("already-parsed.pdf", "parsed", true, month),
            CreateDocument("second.pdf", "second", false, month),
            CreateDocument("other-month.pdf", "other", false, new DateOnly(2026, 12, 1)),
            CreateDocument("no-folder.pdf", "none", false, null));
        await _context.SaveChangesAsync();

        var result = await _service.ParseFilesAsync(month);

        Assert.Multiple(() =>
        {
            Assert.That(result.IsSuccess, Is.True);
            Assert.That(result.Value, Is.EqualTo(2));
            Assert.That(_context.Documents.Count(document => document.Parsed), Is.EqualTo(3));
        });
        await _googleDriveService.Received(1).DownloadFileAsync("first");
        await _googleDriveService.Received(1).DownloadFileAsync("second");
        await _googleDriveService.DidNotReceive().DownloadFileAsync("parsed");
        await _googleDriveService.DidNotReceive().DownloadFileAsync("other");
        await _googleDriveService.DidNotReceive().DownloadFileAsync("none");
    }

    [Test]
    public async Task ParseFilesAsync_ForMonthWithNoUnparsedDocuments_DoesNotCallParser()
    {
        var month = new DateOnly(2026, 11, 1);
        _context.Documents.Add(CreateDocument("parsed.pdf", "parsed", true, month));
        await _context.SaveChangesAsync();

        var result = await _service.ParseFilesAsync(month);

        Assert.Multiple(() =>
        {
            Assert.That(result.IsSuccess, Is.True);
            Assert.That(result.Value, Is.Zero);
        });
        await _llamaIndexService.DidNotReceive()
            .UploadFileAndCreateJobAsync(Arg.Any<byte[]>(), Arg.Any<string>());
    }

    private static Document CreateDocument(
        string name,
        string externalRef,
        bool parsed,
        DateOnly? invoiceDateFromFolder)
    {
        return new Document(
            name,
            externalRef,
            orphaned: false,
            taxRate: null,
            taxAmount: null,
            total: null,
            subTotal: null,
            invoiceDate: null,
            invoiceNumber: null,
            parsed,
            skonto: null,
            invoiceDateFromFolder: invoiceDateFromFolder);
    }
}
