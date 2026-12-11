using System.Text.Json;
using TaxFiler.Service;
using WireMock.RequestBuilders;
using WireMock.ResponseBuilders;
using WireMock.Server;

namespace TaxFiler.IntegrationTests.Infrastructure;

/// <summary>
/// A WireMock server that impersonates the Google Drive REST API
/// (<c>/drive/v3/files</c>) together with a <see cref="IGoogleDriveServiceFactory"/>
/// that points the real Google Drive client at it.
/// </summary>
public sealed class GoogleDriveWireMock : IDisposable
{
    private readonly WireMockServer _server;

    public IGoogleDriveServiceFactory Factory { get; }

    /// <summary>
    /// Base URI for the Drive client. The real service defaults to
    /// <c>https://www.googleapis.com/drive/v3/</c>, so the <c>drive/v3</c> segment is
    /// included here to keep the request paths identical to production.
    /// </summary>
    public string BaseUri => _server.Url! + "/drive/v3/";

    public GoogleDriveWireMock()
    {
        _server = WireMockServer.Start();
        Factory = new FakeGoogleDriveServiceFactory(BaseUri);
    }

    /// <summary>Stubs a <c>files.list</c> response for requests whose <c>q</c> value satisfies the predicate.</summary>
    public void StubFilesList(Func<string, bool> qPredicate, params (string Id, string Name, string MimeType)[] files)
    {
        var body = JsonSerializer.Serialize(new
        {
            kind = "drive#fileList",
            files = files.Select(f => new { id = f.Id, name = f.Name, mimeType = f.MimeType })
        });

        _server
            .Given(Request.Create()
                .WithPath("/drive/v3/files")
                .UsingGet()
                .WithParam(d => d.TryGetValue("q", out var values) && values.Any(qPredicate)))
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithHeader("Content-Type", "application/json")
                .WithBody(body));
    }

    /// <summary>Stubs a year folder lookup as performed by <c>FindFolderIdAsync</c>.</summary>
    public void StubYearFolder(string year, string folderId) =>
        StubFilesList(
            q => q.Contains($"name='{year}'") && q.Contains("trashed=false"),
            (folderId, year, "application/vnd.google-apps.folder"));

    /// <summary>Stubs a month folder lookup as performed by <c>FindFolderIdAsync</c>.</summary>
    public void StubMonthFolder(string yearFolderId, string month, string folderId) =>
        StubFilesList(
            q => q.Contains($"'{yearFolderId}' in parents") && q.Contains($"name='{month}'"),
            (folderId, month, "application/vnd.google-apps.folder"));

    /// <summary>Stubs the files-inside-month-folder lookup.</summary>
    public void StubMonthFiles(string monthFolderId, params (string Id, string Name)[] files) =>
        StubFilesList(
            q => q.Contains($"'{monthFolderId}' in parents"),
            files.Select(f => (f.Id, f.Name, "application/pdf")).ToArray());

    /// <summary>Stubs the media download endpoint (<c>files.get</c> with <c>alt=media</c>).</summary>
    public void StubFileDownload(string fileId, byte[] content)
    {
        _server
            .Given(Request.Create()
                .WithPath($"/drive/v3/files/{fileId}")
                .UsingGet())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithHeader("Content-Type", "application/pdf")
                .WithBody(content));
    }

    public void Dispose() => _server.Dispose();
}
