using NSubstitute;
using NUnit.Framework;
using TaxFiler.DB.Model;
using TaxFiler.Model.Csv;

namespace TaxFiler.Service.Test;

/// <summary>
/// Tests for the ApplyBusinessOperations feature: when new transactions are
/// imported, matching KnownBusiness rules set IsIncomeTaxRelevant and/or
/// IsSalesTaxRelevant on the persisted transaction.
/// </summary>
[TestFixture]
public class TransactionServiceApplyBusinessOperationsTests
{
    private TestTaxFilerContext _context;
    private IDocumentMatchingService _mockMatchingService;
    private TransactionService _service;

    [SetUp]
    public void SetUp()
    {
        _context = new TestTaxFilerContext();
        _mockMatchingService = Substitute.For<IDocumentMatchingService>();
        _service = new TransactionService(_context, _mockMatchingService);
    }

    [TearDown]
    public void TearDown()
    {
        _context.Dispose();
    }

    private static TransactionDto MakeTransactionDto(
        string senderReceiver,
        string comment,
        decimal amount = 100m,
        DateTime? bookingDate = null) =>
        new()
        {
            BookingDate = bookingDate ?? new DateTime(2026, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            SenderReceiver = senderReceiver,
            CounterPartyIBAN = "DE00000000000000000000",
            CounterPartyBIC = "TESTBIC",
            Comment = comment,
            Amount = amount
        };

    private async Task AddKnownBusinessAsync(
        string name,
        string? senderFilter,
        string? commentFilter,
        params KnownBusinessOperationType[] operationTypes)
    {
        var business = new KnownBusiness
        {
            Name = name,
            TransactionSenderFilter = senderFilter,
            TransactionCommentFilter = commentFilter,
            Operations = operationTypes
                .Select(t => new KnownBusinessOperation { OperationType = t })
                .ToList()
        };
        await _context.KnownBusinesses.AddAsync(business);
        await _context.SaveChangesAsync();
    }

    private async Task AddAccountAsync()
    {
        if (!_context.Accounts.Any())
        {
            await _context.Accounts.AddAsync(new Account { Id = 1, Name = "Test Account" });
            await _context.SaveChangesAsync();
        }
    }

    [Test]
    public async Task AddTransactionsAsync_NoKnownBusinesses_TransactionFlagsRemainFalse()
    {
        await AddAccountAsync();
        var dto = MakeTransactionDto("ACME GmbH", "Invoice 42");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsIncomeTaxRelevant, Is.False);
        Assert.That(saved.IsSalesTaxRelevant, Is.False);
    }

    [Test]
    public async Task AddTransactionsAsync_SenderFilterMatches_SetsIncomeTaxRelevant()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Steuerberater", senderFilter: "ACME",
            commentFilter: null, KnownBusinessOperationType.SetIncomeTaxRelevant);

        var dto = MakeTransactionDto("ACME GmbH", "Monthly fee");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsIncomeTaxRelevant, Is.True);
        Assert.That(saved.IsSalesTaxRelevant, Is.False);
    }

    [Test]
    public async Task AddTransactionsAsync_CommentFilterMatches_SetsSalesTaxRelevant()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Lieferant", senderFilter: null,
            commentFilter: "Miete", KnownBusinessOperationType.SetSalesTaxRelevant);

        var dto = MakeTransactionDto("Hausverwaltung AG", "Miete März 2026");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsSalesTaxRelevant, Is.True);
        Assert.That(saved.IsIncomeTaxRelevant, Is.False);
    }

    [Test]
    public async Task AddTransactionsAsync_BothFiltersMatch_BothFlagsSet()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Firma X", senderFilter: "ACME", commentFilter: "Invoice",
            KnownBusinessOperationType.SetIncomeTaxRelevant,
            KnownBusinessOperationType.SetSalesTaxRelevant);

        var dto = MakeTransactionDto("ACME Corp", "Invoice 2026-001");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsIncomeTaxRelevant, Is.True);
        Assert.That(saved.IsSalesTaxRelevant, Is.True);
    }

    [Test]
    public async Task AddTransactionsAsync_SenderFilterDoesNotMatch_FlagsRemainFalse()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Firma Y", senderFilter: "XYZ",
            commentFilter: null, KnownBusinessOperationType.SetIncomeTaxRelevant);

        var dto = MakeTransactionDto("ACME GmbH", "Invoice 99");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsIncomeTaxRelevant, Is.False);
    }

    [Test]
    public async Task AddTransactionsAsync_SenderMatchesButCommentDoesNot_FlagsRemainFalse()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Firma Z", senderFilter: "ACME", commentFilter: "Miete",
            KnownBusinessOperationType.SetIncomeTaxRelevant);

        var dto = MakeTransactionDto("ACME GmbH", "Invoice 42");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsIncomeTaxRelevant, Is.False);
    }

    [Test]
    public async Task AddTransactionsAsync_MultipleTransactions_EachAppliedIndependently()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Steuer", senderFilter: "ACME",
            commentFilter: null, KnownBusinessOperationType.SetIncomeTaxRelevant);

        var dto1 = MakeTransactionDto("ACME GmbH", "Fee",
            bookingDate: new DateTime(2026, 1, 10, 0, 0, 0, DateTimeKind.Utc));
        var dto2 = MakeTransactionDto("Other AG", "Payment",
            bookingDate: new DateTime(2026, 1, 11, 0, 0, 0, DateTimeKind.Utc));

        await _service.AddTransactionsAsync([dto1, dto2]);

        var transactions = _context.Transactions.OrderBy(t => t.TransactionDateTime).ToList();
        Assert.That(transactions, Has.Count.EqualTo(2));
        Assert.That(transactions[0].IsIncomeTaxRelevant, Is.True,  "ACME should be income-tax relevant");
        Assert.That(transactions[1].IsIncomeTaxRelevant, Is.False, "Other AG should not be income-tax relevant");
    }

    [Test]
    public async Task AddTransactionsAsync_MatchIsCaseInsensitive()
    {
        await AddAccountAsync();
        await AddKnownBusinessAsync("Case test", senderFilter: "acme",
            commentFilter: null, KnownBusinessOperationType.SetSalesTaxRelevant);

        var dto = MakeTransactionDto("ACME GmbH", "Payment");

        await _service.AddTransactionsAsync([dto]);

        var saved = _context.Transactions.Single();
        Assert.That(saved.IsSalesTaxRelevant, Is.True);
    }

    [Test]
    public async Task AddTransactionsAsync_DuplicateTransactionSkipped_NoNewEntryAdded()
    {
        await AddAccountAsync();
        var dto = MakeTransactionDto("ACME GmbH", "Invoice 42", 100m);

        // First import
        await _service.AddTransactionsAsync([dto]);
        // Second import of the same transaction
        await _service.AddTransactionsAsync([dto]);

        Assert.That(_context.Transactions.Count(), Is.EqualTo(1));
    }
}
