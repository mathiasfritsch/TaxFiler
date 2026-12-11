using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;
using TaxFiler.DB.Model;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// Seeds a realistic-looking but fully anonymized data set. All names, invoice
/// numbers, amounts and dates are fictional and do not correspond to any real
/// transaction or document.
/// </summary>
public static class TestDataSeeder
{
    public const int SeedYear = 2025;
    public const int SeedMonth = 11;

    public static readonly DateOnly SeedYearMonth = new(SeedYear, SeedMonth, 1);

    public sealed record SeedResult(
        int AccountId,
        IReadOnlyList<int> TransactionIds,
        IReadOnlyList<int> DocumentIds,
        IReadOnlyList<int> CategoryIds,
        IReadOnlyList<int> KnownBusinessIds);

    private static readonly DateTime BuerobedarfDate = DateTime.SpecifyKind(new DateTime(2025, 11, 10, 10, 15, 0), DateTimeKind.Utc);
    private static readonly DateTime CloudsoftDate = DateTime.SpecifyKind(new DateTime(2025, 11, 12, 9, 30, 0), DateTimeKind.Utc);
    private static readonly DateTime HotelDate = DateTime.SpecifyKind(new DateTime(2025, 11, 15, 18, 0, 0), DateTimeKind.Utc);
    private static readonly DateTime ReweDate = DateTime.SpecifyKind(new DateTime(2025, 11, 20, 12, 45, 0), DateTimeKind.Utc);

    public static async Task<SeedResult> SeedAsync(TaxFilerContext context)
    {
        var account = new Account { Name = "Geschäftskonto" };
        context.Accounts.Add(account);

        var categories = new[]
        {
            new Category { Name = "Büromaterial" },
            new Category { Name = "Software & Lizenzen" },
            new Category { Name = "Reisekosten" }
        };
        context.Categories.AddRange(categories);

        var knownBusinesses = new[]
        {
            new KnownBusiness
            {
                Name = "Bürobedarf Muster GmbH",
                TransactionSenderFilter = "Bürobedarf Muster GmbH",
                Operations =
                {
                    new KnownBusinessOperation { OperationType = KnownBusinessOperationType.SetSalesTaxRelevant },
                    new KnownBusinessOperation { OperationType = KnownBusinessOperationType.SetIncomeTaxRelevant }
                }
            },
            new KnownBusiness
            {
                Name = "CloudSoft Beispiel AG",
                TransactionSenderFilter = "CloudSoft Beispiel AG",
                Operations =
                {
                    new KnownBusinessOperation { OperationType = KnownBusinessOperationType.SetIncomeTaxRelevant }
                }
            }
        };
        context.KnownBusinesses.AddRange(knownBusinesses);

        await context.SaveChangesAsync();

        // Documents. ExternalRef values are Drive ids from the WireMock stubs; they
        // carry no meaning outside the test.
        var documents = new[]
        {
            new Document
            {
                Name = "rechnung-bueromaterial.pdf",
                ExternalRef = "drive-file-1001",
                Orphaned = false,
                Parsed = true,
                InvoiceNumber = "RE-2025-001",
                InvoiceDate = new DateOnly(2025, 11, 10),
                SubTotal = 100.00m,
                Total = 119.00m,
                TaxRate = 19m,
                TaxAmount = 19.00m,
                Skonto = 2.00m,
                VendorName = "Bürobedarf Muster GmbH",
                InvoiceDateFromFolder = SeedYearMonth
            },
            new Document
            {
                Name = "rechnung-software.pdf",
                ExternalRef = "drive-file-1002",
                Orphaned = false,
                Parsed = true,
                InvoiceNumber = "RG-2025-8841",
                InvoiceDate = new DateOnly(2025, 11, 12),
                SubTotal = 50.00m,
                Total = 59.50m,
                TaxRate = 19m,
                TaxAmount = 9.50m,
                VendorName = "CloudSoft Beispiel AG",
                InvoiceDateFromFolder = SeedYearMonth
            },
            new Document
            {
                Name = "beleg-hotel.pdf",
                ExternalRef = "drive-file-1003",
                Orphaned = false,
                Parsed = true,
                InvoiceNumber = "BE-7711",
                InvoiceDate = new DateOnly(2025, 11, 15),
                SubTotal = 165.00m,
                Total = 196.35m,
                TaxRate = 19m,
                TaxAmount = 31.35m,
                VendorName = "Hotel Zur Linde",
                InvoiceDateFromFolder = SeedYearMonth
            },
            new Document
            {
                Name = "quittung-unbekannt.pdf",
                ExternalRef = "drive-file-1004",
                Orphaned = false,
                Parsed = true,
                InvoiceNumber = "Q-0001",
                InvoiceDate = new DateOnly(2025, 12, 1),
                SubTotal = 10.00m,
                Total = 11.90m,
                TaxRate = 19m,
                TaxAmount = 1.90m,
                VendorName = "Unbekannter Laden",
                InvoiceDateFromFolder = new DateOnly(2025, 12, 1)
            }
        };
        context.Documents.AddRange(documents);

        await context.SaveChangesAsync();

        var transactions = new[]
        {
            new Transaction
            {
                AccountId = account.Id,
                NetAmount = 100.00m,
                GrossAmount = 119.00m,
                TaxAmount = 19.00m,
                TaxRate = 19m,
                Counterparty = "Bürobedarf Muster GmbH",
                TransactionReference = "",
                TransactionDateTime = BuerobedarfDate,
                TransactionNote = "Rechnung RE-2025-001",
                IsOutgoing = true,
                TaxMonth = SeedMonth,
                TaxYear = SeedYear,
                SenderReceiver = "Bürobedarf Muster GmbH",
                CategoryId = categories[0].Id
            },
            new Transaction
            {
                AccountId = account.Id,
                NetAmount = 50.00m,
                GrossAmount = 59.50m,
                TaxAmount = 9.50m,
                TaxRate = 19m,
                Counterparty = "CloudSoft Beispiel AG",
                TransactionReference = "",
                TransactionDateTime = CloudsoftDate,
                TransactionNote = "Cloud Software Rechnung RG-2025-8841",
                IsOutgoing = true,
                TaxMonth = SeedMonth,
                TaxYear = SeedYear,
                SenderReceiver = "CloudSoft Beispiel AG",
                CategoryId = categories[1].Id
            },
            new Transaction
            {
                AccountId = account.Id,
                NetAmount = 165.00m,
                GrossAmount = 196.35m,
                TaxAmount = 31.35m,
                TaxRate = 19m,
                Counterparty = "Hotel Zur Linde",
                TransactionReference = "",
                TransactionDateTime = HotelDate,
                TransactionNote = "Übernachtung BE-7711",
                IsOutgoing = true,
                TaxMonth = SeedMonth,
                TaxYear = SeedYear,
                SenderReceiver = "Hotel Zur Linde",
                CategoryId = categories[2].Id
            },
            new Transaction
            {
                AccountId = account.Id,
                NetAmount = null,
                GrossAmount = 23.41m,
                TaxAmount = null,
                TaxRate = null,
                Counterparty = "Rewe Markt GmbH",
                TransactionReference = "",
                TransactionDateTime = ReweDate,
                TransactionNote = "Lebensmitteleinkauf",
                IsOutgoing = true,
                TaxMonth = SeedMonth,
                TaxYear = SeedYear,
                SenderReceiver = "Rewe Markt GmbH"
            }
        };
        context.Transactions.AddRange(transactions);

        await context.SaveChangesAsync();

        return new SeedResult(
            account.Id,
            transactions.Select(t => t.Id).ToArray(),
            documents.Select(d => d.Id).ToArray(),
            categories.Select(c => c.Id).ToArray(),
            knownBusinesses.Select(b => b.Id).ToArray());
    }
}
