using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// Common base for integration test fixtures: every test gets a fresh
/// <see cref="TaxFilerContext"/> against the shared PostgreSQL container and an
/// empty database.
/// </summary>
public abstract class IntegrationTestBase
{
    protected TaxFilerContext Context { get; private set; } = null!;

    [SetUp]
    public async Task SetUp()
    {
        Context = GlobalTestSetup.NewContext();
        await ResetDatabaseAsync();
    }

    [TearDown]
    public void TearDown()
    {
        Context.Dispose();
    }

    private async Task ResetDatabaseAsync()
    {
        // Children first, then parents, to satisfy foreign key constraints.
        await Context.TransactionDocuments.ExecuteDeleteAsync();
        await Context.Transactions.ExecuteDeleteAsync();
        await Context.Documents.ExecuteDeleteAsync();
        await Context.KnownBusinessOperations.ExecuteDeleteAsync();
        await Context.KnownBusinesses.ExecuteDeleteAsync();
        await Context.Categories.ExecuteDeleteAsync();
        await Context.Accounts.ExecuteDeleteAsync();
    }
}
