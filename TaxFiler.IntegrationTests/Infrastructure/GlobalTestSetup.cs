using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using TaxFiler.DB;
using Testcontainers.PostgreSql;

namespace TaxFiler.IntegrationTests;

/// <summary>
/// Starts a single PostgreSQL container for the whole test assembly and applies
/// the EF Core migrations from <see cref="TaxFilerContext"/>. Test fixtures are
/// expected to clear tables between tests; the container lives for the entire run.
/// </summary>
[SetUpFixture]
public class GlobalTestSetup
{
    private static PostgreSqlContainer _postgres = null!;

    [OneTimeSetUp]
    public async Task OneTimeSetUp()
    {
        _postgres = new PostgreSqlBuilder("postgres:16-alpine")
            .WithDatabase("taxfiler")
            .WithUsername("taxfiler_user")
            .WithPassword("taxfiler_password")
            .Build();

        await _postgres.StartAsync();

        // TaxFilerContext prefers this environment variable over configuration.
        Environment.SetEnvironmentVariable("POSTGRESQLCONNSTR_TaxFilerNeonDB", _postgres.GetConnectionString());

        await using var context = NewContext();
        await context.Database.MigrateAsync();
    }

    [OneTimeTearDown]
    public async Task OneTimeTearDown()
    {
        Environment.SetEnvironmentVariable("POSTGRESQLCONNSTR_TaxFilerNeonDB", null);
        if (_postgres is not null)
        {
            await _postgres.DisposeAsync();
        }
    }

    public static TaxFilerContext NewContext() =>
        new(new ConfigurationBuilder().Build());
}
