using Google.Apis.Drive.v3;

namespace TaxFiler.Service;

/// <summary>
/// Creates <see cref="DriveService"/> instances. Tests can replace this with a
/// factory that points the Google Drive client at a WireMock server.
/// </summary>
public interface IGoogleDriveServiceFactory
{
    DriveService CreateDriveService();
}
