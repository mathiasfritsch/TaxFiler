using System.Text;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Drive.v3;
using Google.Apis.Services;
using Microsoft.Extensions.Options;
using TaxFiler.Model;

namespace TaxFiler.Service;

public class GoogleDriveServiceFactory(IOptions<GoogleDriveSettings> settings) : IGoogleDriveServiceFactory
{
    public DriveService CreateDriveService()
    {
        string[] scopes = [DriveService.Scope.DriveReadonly];

        string secretEnc = settings.Value.GoogleApplicationCredentials;
        byte[] decodedBytes = Convert.FromBase64String(secretEnc);
        string decodedString = Encoding.UTF8.GetString(decodedBytes);

        var credential = CredentialFactory.FromJson<ServiceAccountCredential>(decodedString)
            .ToGoogleCredential()
            .CreateScoped(scopes);

        return new DriveService(new BaseClientService.Initializer
        {
            HttpClientInitializer = credential,
            ApplicationName = "TaxFiler",
        });
    }
}
