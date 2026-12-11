using Microsoft.Identity.Web;
using Microsoft.Identity.Web.UI;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using TaxFiler.DB;
using TaxFiler.Model;
using TaxFiler.Service;
using Microsoft.EntityFrameworkCore;
using Refit;
using TaxFiler.Service.LlamaClient;
using TaxFiler.Service.LlamaIndex;
using Scalar.AspNetCore;

namespace TaxFiler.Server;

public class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        builder.Configuration.AddUserSecrets<Program>();
        builder.Services.AddControllersWithViews()
            .AddMicrosoftIdentityUI();
        builder.Services.AddDbContext<TaxFilerContext>();
        builder.Services.AddScoped<ISyncService, SyncService>();
        builder.Services.AddScoped<IParseService, ParseService>();
        builder.Services.AddScoped<IGoogleDriveService, GoogleDriveService>();
        builder.Services.AddScoped<IGoogleDriveServiceFactory, GoogleDriveServiceFactory>();
        builder.Services.AddScoped<IDocumentService, DocumenService>();
        builder.Services.AddScoped<ITransactionService, TransactionService>();
        builder.Services.AddScoped<IAccountService, AccountService>();
        builder.Services.AddScoped<IKnownBusinessService, KnownBusinessService>();
        builder.Services.AddScoped<ICategoryService, CategoryService>();
        builder.Services.AddScoped<ILlamaIndexService, LlamaIndexService>();
        
        // Document Matching Services
        builder.Services.AddScoped<IDocumentMatchingService, DocumentMatchingService>();
        builder.Services.AddScoped<IAmountMatcher, AmountMatcher>();
        builder.Services.AddScoped<IDateMatcher, DateMatcher>();
        builder.Services.AddScoped<IVendorMatcher, VendorMatcher>();
        builder.Services.AddScoped<IReferenceMatcher, ReferenceMatcher>();
        
        // Document Matching Configuration
        builder.Services.AddSingleton<MatchingConfiguration>(provider =>
        {
            var config = new MatchingConfiguration();
            // Configure default matching configuration
            // These values can be overridden via configuration files or environment variables
            return config;
        });
        builder.Services.Configure<GoogleDriveSettings>(builder.Configuration.GetSection("GoogleDriveSettings"));
        builder.Services.AddTransient<LlamaBearerTokenHandler>();
        builder.Services
            .AddRefitClient<ILlamaApiClient>()
            .ConfigureHttpClient(c =>
            {
                c.BaseAddress = new Uri("https://api.cloud.llamaindex.ai");
            })
            .AddHttpMessageHandler<LlamaBearerTokenHandler>();
            
        builder.Services.AddControllers();
        builder.Services.AddMicrosoftIdentityWebAppAuthentication(builder.Configuration, "EntraId");
        builder.Services.AddOpenApi("v1", options =>
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                var info = document.Info ?? new OpenApiInfo();
                info.Title = "TaxFiler API";
                info.Version = "v1";
                document.Info = info;

                var components = document.Components ?? new OpenApiComponents();
                var securitySchemes = components.SecuritySchemes ?? new Dictionary<string, IOpenApiSecurityScheme>();
                securitySchemes.Add("oauth2", new OpenApiSecurityScheme
                {
                    Description = "EntraId",
                    Type = SecuritySchemeType.OAuth2,
                    Flows = new OpenApiOAuthFlows
                    {
                        AuthorizationCode = new OpenApiOAuthFlow
                        {
                            AuthorizationUrl =
                                new Uri(
                                    "https://login.microsoftonline.com/b925eae5-3023-4f8d-8414-8c56b7cee858/oauth2/v2.0/authorize"),
                            TokenUrl = new Uri(
                                "https://login.microsoftonline.com/b925eae5-3023-4f8d-8414-8c56b7cee858/oauth2/v2.0/token"),
                            Scopes = new Dictionary<string, string>
                            {
                                { "api://533594db-31dc-4f88-83e9-b9c0f3a47922/default_access", "Access as User" }
                            }
                        }
                    }
                });
                components.SecuritySchemes = securitySchemes;
                document.Components = components;

                document.Security ??= new List<OpenApiSecurityRequirement>();
                document.Security.Add(new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference("oauth2", document, null)] = new List<string>()
                });

                return Task.CompletedTask;
            });
        });

        var app = builder.Build();
        
        using (var scope = app.Services.CreateScope())
        {
            var services = scope.ServiceProvider;
            try
            {
                var context = services.GetRequiredService<TaxFilerContext>();
                context.Database.Migrate();
                Console.WriteLine("Database migrations applied successfully.");
            }
            catch (Exception ex)
            {
                var logger = services.GetRequiredService<ILogger<Program>>();
                logger.LogError(ex, "An error occurred while migrating the database.");
            }
        }

        app.UseDefaultFiles();
        app.UseStaticFiles();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
            app.MapScalarApiReference(options =>
            {
                options.AddPreferredSecuritySchemes("oauth2");
                options.AddAuthorizationCodeFlow("oauth2", flow =>
                {
                    flow.ClientId = "533594db-31dc-4f88-83e9-b9c0f3a47922";
                    flow.Pkce = Pkce.Sha256;
                });
                options.AddDefaultScopes("oauth2",
                    new[] { "api://533594db-31dc-4f88-83e9-b9c0f3a47922/default_access" });
            });
        }

        app.UseHttpsRedirection();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();
        app.MapFallbackToFile("/index.html");

        app.Run();
    }
}