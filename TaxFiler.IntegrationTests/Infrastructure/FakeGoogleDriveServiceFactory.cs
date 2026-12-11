using Google.Apis.Drive.v3;
using Google.Apis.Services;
using TaxFiler.Service;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// Builds a <see cref="DriveService"/> whose base URI points at a WireMock server
/// instead of the real Google Drive endpoint.
/// </summary>
public sealed class FakeGoogleDriveServiceFactory(string wireMockBaseUrl) : IGoogleDriveServiceFactory
{
    public DriveService CreateDriveService()
    {
        return new DriveService(new BaseClientService.Initializer
        {
            BaseUri = wireMockBaseUrl,
            ApplicationName = "TaxFiler.IntegrationTests",
            HttpClientInitializer = new NullCredentialInitializer()
        });
    }
}
