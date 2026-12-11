using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;
using TaxFiler.IntegrationTests.Infrastructure;
using TaxFiler.Service;

namespace TaxFiler.IntegrationTests;

[TestFixture]
[Category("Integration")]
public class DocumentMatchingIntegrationTests : IntegrationTestBase
{
    private static DocumentMatchingService CreateMatchingService(TaxFilerContext context) =>
        new(context, new MatchingConfiguration(), new AmountMatcher(), new DateMatcher(),
            new VendorMatcher(), new ReferenceMatcher());

    [Test]
    public async Task DocumentMatchesAsync_RanksTheCorrespondingDocumentFirst()
    {
        var seed = await TestDataSeeder.SeedAsync(Context);

        var service = CreateMatchingService(Context);
        var matches = (await service.DocumentMatchesAsync(seed.TransactionIds[0], unconnectedOnly: true))
            .ToList();

        Assert.That(matches, Is.Not.Empty);
        Assert.Multiple(() =>
        {
            Assert.That(matches[0].Document.Id, Is.EqualTo(seed.DocumentIds[0]));
            Assert.That(matches[0].MatchScore, Is.GreaterThanOrEqualTo(0.5));
            Assert.That(matches[0].Document.VendorName, Is.EqualTo("Bürobedarf Muster GmbH"));
        });
    }

    [Test]
    public async Task AutoAssignDocumentsAsync_LinksMatchingDocuments_AndLeavesUnmatchedUntouched()
    {
        var seed = await TestDataSeeder.SeedAsync(Context);

        var service = new TransactionService(Context, CreateMatchingService(Context));
        var result = await service.AutoAssignDocumentsAsync(TestDataSeeder.SeedYearMonth);

        Assert.Multiple(() =>
        {
            Assert.That(result.TotalProcessed, Is.EqualTo(4));
            Assert.That(result.AssignedCount, Is.EqualTo(3));
            Assert.That(result.SkippedCount, Is.EqualTo(1));
        });

        var links = await Context.TransactionDocuments.ToListAsync();
        Assert.That(links, Has.Count.EqualTo(3));

        var linked = await Context.TransactionDocuments
            .Include(td => td.Transaction)
            .Include(td => td.Document)
            .ToDictionaryAsync(td => td.Document.Name);

        Assert.Multiple(() =>
        {
            Assert.That(linked["rechnung-bueromaterial.pdf"].Transaction.Counterparty,
                Is.EqualTo("Bürobedarf Muster GmbH"));
            Assert.That(linked["rechnung-software.pdf"].Transaction.Counterparty,
                Is.EqualTo("CloudSoft Beispiel AG"));
            Assert.That(linked["beleg-hotel.pdf"].Transaction.Counterparty,
                Is.EqualTo("Hotel Zur Linde"));

            // The unmatched grocery transaction must remain unlinked.
            var rewe = Context.Transactions.Single(t => t.Counterparty == "Rewe Markt GmbH");
            Assert.That(rewe.TransactionDocuments, Is.Empty);
        });
    }
}
