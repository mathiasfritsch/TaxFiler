using Google.Apis.Http;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// A no-op Google API client initializer. WireMock does not require authorization,
/// so the test Drive client skips the real OAuth service-account token exchange.
/// </summary>
public sealed class NullCredentialInitializer : IConfigurableHttpClientInitializer
{
    public void Initialize(ConfigurableHttpClient httpClient)
    {
        // Intentionally empty: no Authorization header is added.
    }
}
