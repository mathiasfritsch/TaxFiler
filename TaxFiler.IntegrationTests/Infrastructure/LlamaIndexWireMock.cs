using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Refit;
using TaxFiler.Service.LlamaClient;
using TaxFiler.Service.LlamaIndex;
using WireMock.RequestBuilders;
using WireMock.ResponseBuilders;
using WireMock.Server;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// A WireMock server that impersonates the LlamaIndex Cloud API together with a
/// real Refit client (<see cref="ILlamaApiClient"/>) pointing at it.
/// </summary>
public sealed class LlamaIndexWireMock : IDisposable
{
    private readonly WireMockServer _server;

    public string BaseUri => _server.Url!;

    public LlamaIndexWireMock()
    {
        _server = WireMockServer.Start();
    }

    /// <summary>
    /// Builds the production <see cref="LlamaIndexService"/> wired to this WireMock
    /// server with a fake API key and agent id.
    /// </summary>
    public ILlamaIndexService CreateService(string agentId = "test-agent-id")
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["LlamaParse:ApiKey"] = "test-api-key",
                ["LlamaParse:AgentId"] = agentId
            })
            .Build();

        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddTransient<LlamaBearerTokenHandler>();
        services
            .AddRefitClient<ILlamaApiClient>()
            .ConfigureHttpClient(client => client.BaseAddress = new Uri(BaseUri))
            .AddHttpMessageHandler<LlamaBearerTokenHandler>();

        var provider = services.BuildServiceProvider();
        return new LlamaIndexService(provider.GetRequiredService<ILlamaApiClient>(), configuration);
    }

    /// <summary>
    /// Stubs the full upload → create job → poll → result flow with an immediately
    /// successful job.
    /// </summary>
    public void StubSuccessfulExtraction(
        string fileId = "uploaded-file-1",
        string jobId = "job-1",
        string runId = "run-1",
        InvoiceResult? invoice = null)
    {
        invoice ??= new InvoiceResult
        {
            InvoiceNumber = "RE-2025-0001",
            InvoiceDate = "12.11.2025",
            Total = 119.00m,
            SubTotal = 100.00m,
            TaxAmount = 19.00m,
            TaxRate = 19m,
            Skonto = 2.00m,
            Merchant = new MerchantInfo { Name = "Bürobedarf Muster GmbH" }
        };

        _server
            .Given(Request.Create()
                .WithPath("/api/v1/files")
                .UsingPost())
            .RespondWith(JsonResponse(new { Id = fileId }));

        _server
            .Given(Request.Create()
                .WithPath("/api/v1/extraction/jobs")
                .UsingPost())
            .RespondWith(JsonResponse(new { id = jobId }));

        _server
            .Given(Request.Create()
                .WithPath($"/api/v1/extraction/jobs/{jobId}")
                .UsingGet())
            .RespondWith(JsonResponse(new { id = jobId, status = "SUCCESS" }));

        _server
            .Given(Request.Create()
                .WithPath($"/api/v1/extraction/jobs/{jobId}/result")
                .UsingGet())
            .RespondWith(JsonResponse(new
            {
                run_id = runId,
                data = new
                {
                    invoiceNumber = invoice.InvoiceNumber,
                    invoiceDate = invoice.InvoiceDate,
                    total = invoice.Total,
                    subTotal = invoice.SubTotal,
                    taxAmount = invoice.TaxAmount,
                    taxRate = invoice.TaxRate,
                    skonto = invoice.Skonto,
                    merchant = invoice.Merchant is null
                        ? null
                        : new { name = invoice.Merchant.Name }
                }
            }));
    }

    private static IResponseBuilder JsonResponse(object body) =>
        Response.Create()
            .WithStatusCode(200)
            .WithHeader("Content-Type", "application/json")
            .WithBody(System.Text.Json.JsonSerializer.Serialize(body));

    public void Dispose() => _server.Dispose();
}
