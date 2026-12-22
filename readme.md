# TaxFiler

A document and transaction management system for managing and automatically assigning tax documents.

## Overview

TaxFiler is a full-stack web application designed to manage financial transactions and associated documents. The system provides intelligent automatic assignment of documents to transactions based on multiple criteria such as amount, date, vendor, and reference numbers.

## Local Development

This section covers running the full stack locally (API + Angular SPA + PostgreSQL).

### Prerequisites

- [.NET SDK 11.0.100](https://dotnet.microsoft.com/download) (pinned in `global.json`)
- [Node.js 20+](https://nodejs.org/) and npm (Angular 22)
- [Docker](https://www.docker.com/products/docker-desktop/) (for the local PostgreSQL database)

### 1. Start PostgreSQL

The repository ships a `docker-compose.yml` with a local PostgreSQL instance that matches the
default local connection string:

```bash
docker compose up -d
```

This starts a `taxfiler-postgres` container with:

| Setting  | Value               |
|----------|---------------------|
| Database | `taxfiler`          |
| User     | `taxfiler_user`     |
| Password | `taxfiler_password` |
| Port     | `5432`              |

### 2. Configure user secrets

The backend resolves its database connection string from user secrets. Point it at the local
PostgreSQL instance started above:

```bash
dotnet user-secrets set "ConnectionStrings:TaxFilerNeonDB" "Host=localhost;Port=5432;Database=taxfiler;Username=taxfiler_user;Password=taxfiler_password;SSL Mode=Prefer;Include Error Detail=true" --project TaxFiler.Server
```

Optional integrations (Google Drive, LlamaIndex):

```bash
dotnet user-secrets set "GoogleDriveSettings:GoogleApplicationCredentials" "<base64-service-account-json>" --project TaxFiler.Server
dotnet user-secrets set "LlamaParse:ApiKey" "<llama-api-key>" --project TaxFiler.Server
dotnet user-secrets set "LlamaParse:AgentId" "<agent-id>" --project TaxFiler.Server
```

### 3. Install frontend dependencies

```bash
cd taxfiler.client
npm install
```

### 4. Start the application

From the repository root:

```bash
dotnet run --project TaxFiler.Server --launch-profile https
```

This single command:

1. Builds and starts the ASP.NET Core API.
2. Applies pending EF Core migrations to the local database.
3. Launches the Angular development server via the SPA proxy.

| Service            | URL                            |
|--------------------|--------------------------------|
| Frontend (Angular) | `https://localhost:4200`       |
| API (HTTPS)        | `https://localhost:7081`       |
| API (HTTP)         | `http://localhost:5044`        |
| Scalar API Reference | `https://localhost:7081/scalar/v1` |

### Running the frontend separately (optional)

The SPA proxy already starts the Angular dev server automatically, so you normally don't need
this step. To run it manually:

```bash
cd taxfiler.client
npm start
```

The dev server serves over HTTPS using the development certificate in
`%APPDATA%\ASP.NET\https\taxfiler.client.pem` (generated automatically by the `prestart` script).

##  Architecture

### Backend (.NET 11)
- **TaxFiler.Server**: ASP.NET Core Web API with Scalar API Reference
- **TaxFiler.DB**: Entity Framework Core with PostgreSQL
- **TaxFiler.Service**: Business logic and matching algorithms
- **TaxFiler.Model**: Data models and DTOs
- **TaxFiler.Service.Test**: Unit and integration tests (NUnit)

### Frontend (Angular 22)
- **taxfiler.client**: Angular Standalone Components with Helix UI
- **AG Grid**: High-performance data grids for transactions and documents

## Key Features

### 1. Transaction Management
- Monthly view of transactions
- Inline editing with AG Grid
- CSV import from bank transactions
- Sales tax and income tax relevance flags
- Report export

### 2. Document Management
- Google Drive integration
- Document synchronization
- Document upload, preview and download
- Metadata extraction (invoice number, date, amount)

### 3. Intelligent Document Assignment
The system uses a sophisticated multi-criteria matching algorithm:

#### Matching Criteria
- **Amount Matching**: With discount calculation (1%, 2%, 3%)
- **Date Matching**: Flexible tolerance (default: 7 days)
- **Vendor Matching**: String similarity (Levenshtein distance)
- **Reference Matching**: Invoice number matching

#### Weighted Scoring
```
Total Score = (Amount × 40%) + (Date × 30%) + (Vendor × 20%) + (Reference × 10%)
```

#### Features
- Direction-independent: Works for both incoming and outgoing transactions
- Configurable thresholds and weights
- Automatic batch assignment for entire months
- Intelligent error handling

### 4. Account Management
- Manage multiple bank accounts
- Account-specific transaction views
- CRUD operations for accounts

### 5. Category Management
- Organize transactions into tax-relevant categories
- CRUD operations for categories
- Categories link to transactions

### 6. Known Businesses
- Maintain a registry of known counterparties/vendors
- Vendor normalization for document matching

### 7. Database Migrations
- Migrations run automatically at application startup
- A manual run is still possible at `/migrations` (not linked in the navigation)

### 8. AI Integration (LlamaIndex)
- Integration with LlamaIndex Cloud API
- Intelligent document analysis
- Bearer Token Authentication

### 9. Document Parsing with LlamaIndex

The system uses LlamaIndex Cloud API to automatically extract structured data from PDF invoices and receipts.

#### Parsing Process

1. **File Upload**: Documents are downloaded from Google Drive and uploaded to LlamaIndex
2. **Job Creation**: An extraction agent job is created with the uploaded file
3. **Polling**: The system polls the job status every 5 seconds until completion (timeout: 300 seconds)
4. **Data Extraction**: Upon success, structured data is extracted and saved to the database

#### Extracted Fields

The following fields are automatically extracted from documents:

| Field | Type | Description |
|-------|------|-------------|
| **InvoiceNumber** | `string` | Invoice or receipt number |
| **InvoiceDate** | `DateOnly` | Date of the invoice (parsed with German culture format) |
| **SubTotal** | `decimal` | Net amount (before tax) |
| **Total** | `decimal` | Gross amount (including tax) |
| **TaxAmount** | `decimal` | Tax amount in currency |
| **TaxRate** | `decimal` | Tax rate as percentage (e.g., 19.0 for 19% VAT) |
| **Skonto** | `decimal?` | Early payment discount if available |
| **VendorName** | `string?` | Name of the merchant/vendor |

#### Implementation Details

**Service Architecture:**
- `ParseService`: Orchestrates the parsing workflow
- `LlamaIndexService`: Handles API communication with LlamaIndex Cloud
- `ILlamaApiClient`: Type-safe Refit HTTP client

**Configuration:**
```json
{
  "LlamaParse": {
    "AgentId": "your-agent-id"
  }
}
```

**API Workflow:**
```
1. POST /files/upload → Upload PDF file
2. POST /extraction/jobs → Create extraction job
3. GET /extraction/jobs/{id} → Poll job status
4. GET /extraction/jobs/{id}/result → Get extracted data
```

**Error Handling:**
- Job status monitoring (SUCCESS, ERROR, CANCELLED)
- Timeout handling for long-running jobs
- German date parsing with fallback
- Validation of required fields

**Example Usage:**
```csharp
var result = await parseService.ParseFilesAsync(documentId);
// Document fields are automatically updated and saved
```

The `Parsed` flag is set to `true` after successful extraction, allowing the system to track which documents have been processed.

## Technology Stack

### Backend
- **.NET 11**: Modern C# web development
- **ASP.NET Core**: RESTful API
- **Entity Framework Core**: ORM
- **PostgreSQL**: Relational database
- **Scalar**: API Reference documentation
- **Microsoft Identity Web**: Entra ID Authentication
- **Refit**: Type-safe HTTP Client
- **NUnit**: Testing framework

### Frontend
- **Angular 22**: Modern web framework
- **Helix UI**: Component library and design system
- **AG Grid**: High-performance data grids
- **NgRx Signals**: Reactive state management
- **TypeScript 6**: Type-safe JavaScript
- **RxJS**: Reactive programming
- **Playwright**: End-to-end testing

## Project Structure

```
TaxFiler/
├── TaxFiler.Server/          # ASP.NET Core Web API
│   ├── Controllers/          # API Endpoints
│   ├── Models/              # Request/Response Models
│   ├── Mapper/              # DTO Mapping
│   └── Program.cs           # Application Setup
├── TaxFiler.DB/             # Data Access Layer
│   ├── Model/               # Entity Models
│   ├── Migrations/          # EF Core Migrations
│   └── TaxFilerContext.cs   # DbContext
├── TaxFiler.Service/        # Business Logic
│   ├── DocumentMatchingService.cs
│   ├── AmountMatcher.cs
│   ├── DateMatcher.cs
│   ├── VendorMatcher.cs
│   ├── ReferenceMatcher.cs
│   ├── GoogleDriveService.cs
│   └── LlamaClient/         # AI Integration
├── TaxFiler.Model/          # Shared Models
│   ├── Dto/                 # Data Transfer Objects
│   ├── Csv/                 # CSV Models
│   └── Llama/               # AI Models
├── TaxFiler.Service.Test/   # Tests
│   ├── DocumentMatchingServiceIntegrationTests.cs
│   ├── AmountMatcherTests.cs
│   ├── DateMatcherTests.cs
│   └── SkontoIntegrationPerformanceTests.cs
└── taxfiler.client/         # Angular Frontend
    └── src/
        └── app/
            ├── transactions/          # Transactions grid
            ├── documents/             # Documents grid
            ├── accounts/              # Accounts grid
            ├── categories/            # Category management
            ├── known-businesses/      # Known-business registry
            ├── migrations/            # Run DB migrations from the UI
            ├── transaction-add/       # Add transaction dialog
            ├── transaction-edit/      # Edit transaction dialog
            ├── document-add/          # Add document dialog
            ├── document-edit/         # Edit document dialog
            ├── document-preview/      # Document preview
            ├── account-add/           # Add account dialog
            ├── category-edit/         # Edit category dialog
            ├── known-business-edit/   # Edit known business dialog
            ├── auto-assign-result-dialog/
            ├── button-cell-renderer/  # AG Grid button cell
            ├── actions-cell-renderer/ # AG Grid actions cell
            ├── model/                 # Frontend models
            └── shared/                # Shared components/services
```

##  Installation & Setup

### Prerequisites
- .NET 11 SDK (pinned in `global.json`)
- Node.js 20+ and npm
- PostgreSQL database (local via `docker compose` or NeonDB)
- Docker (optional, for the local PostgreSQL database)

### Backend Setup

1. **Clone the repository**
```bash
git clone <repository-url>
cd TaxFiler
```

2. **Configure database connection**
```bash
# Configure User Secrets
dotnet user-secrets init --project TaxFiler.Server
dotnet user-secrets set "ConnectionStrings:TaxFilerNeonDB" "Host=...;Database=...;Username=...;Password=..." --project TaxFiler.Server
```

Or set the environment variable:
```bash
set POSTGRESQLCONNSTR_TaxFilerNeonDB=Host=...;Database=...;Username=...;Password=...
```

3. **Run migrations**
```bash
cd TaxFiler.DB
dotnet ef database update
```

4. **Google Drive Settings (optional)**
```bash
dotnet user-secrets set "GoogleDriveSettings:GoogleApplicationCredentials" "<base64-service-account-json>" --project TaxFiler.Server
```

5. **LlamaIndex Configuration (optional)**
```bash
dotnet user-secrets set "LlamaParse:AgentId" "<your-agent-id>" --project TaxFiler.Server
dotnet user-secrets set "LlamaParse:ApiKey" "<your-api-key>" --project TaxFiler.Server
```

6. **Start the backend**
```bash
dotnet run --project TaxFiler.Server --launch-profile https
```

API runs on: `https://localhost:7081` (Scalar API Reference at `/scalar/v1`)

### Frontend Setup

1. **Install dependencies**
```bash
cd taxfiler.client
npm install
```

2. **Start development server**
```bash
npm start
```

Frontend runs on: `https://localhost:4200`

## Authentication

The project uses Microsoft Entra ID (Azure AD) for authentication:

- OAuth2 Authorization Code Flow
- Scalar API Reference supports OAuth2 login
- Configurable via `appsettings.json`

## Testing

### Run backend tests (NUnit)
```bash
dotnet test
```

The default run covers the unit and service tests in `TaxFiler.Service.Test`.
Integration tests live in `TaxFiler.IntegrationTests` and are excluded from the
default run because they need Docker. They spin up a real PostgreSQL database
with Testcontainers and mock the external APIs (Google Drive and LlamaIndex
Cloud) with WireMock, and they use realistic but fully anonymized seed data
(fictional vendors, invoice numbers and amounts), so no real transactions or
documents are reproduced. On GitHub the suite is available as a manually
triggered workflow (`.github/workflows/integration-tests.yml`) and is disabled
by default.

### Running integration tests

Requirements: a running Docker daemon (Docker Desktop on Windows/macOS, or the
Docker service on Linux). Testcontainers pulls the `postgres:16-alpine` image on
the first run.

```bash
dotnet test TaxFiler.IntegrationTests/TaxFiler.IntegrationTests.csproj
```

What the integration tests exercise:

- `SyncServiceIntegrationTests` — Google Drive sync (via WireMock)
- `ParseServiceIntegrationTests` — LlamaIndex parsing (via WireMock)
- `DocumentMatchingIntegrationTests` — document matching and auto-assignment against real PostgreSQL
- `EndToEndIntegrationTests` — full sync → parse → auto-assign flow

> **Windows note:** on machines where a security policy restricts processes
> launched from certain folders (for example a repo checked out under
> `C:\projects`), the VSTest testhost may fail with `Access denied` when it
> tries to open the Docker named pipe. If that happens, run the built test
> assembly from a folder outside the restricted path instead:
>
> ```powershell
> robocopy TaxFiler.IntegrationTests\bin\Debug\net11.0 %TEMP%\taxfiler-itest /E
> dotnet vstest %TEMP%\taxfiler-itest\TaxFiler.IntegrationTests.dll
> ```

### Frontend end-to-end tests (Playwright)
```bash
cd taxfiler.client
npm run test:e2e
```

### Test Coverage
- Unit tests for all matching algorithms
- Integration tests for document matching
- Performance tests for discount calculations
- Backward compatibility tests

## API Endpoints

### Transactions
- `GET /api/Transactions/GetTransactions?yearMonth={yyyy-MM}&accountId={id}` - Get transactions
- `GET /api/Transactions/GetTransaction/{id}` - Get a transaction
- `POST /api/Transactions/AddTransaction` - Create transaction
- `POST /api/Transactions/UpdateTransaction` - Update transaction
- `POST /api/Transactions/Upload` - Import CSV
- `POST /api/Transactions/auto-assign?yearMonth={yyyy-MM}` - Auto-assign documents
- `DELETE /api/Transactions/DeleteTransaction/{id}` - Delete transaction
- `GET /api/Transactions/Download?yearMonth={yyyy-MM}` - Export CSV report
- `GET /api/Transactions/DownloadExcel?yearMonth={yyyy-MM}` - Export Excel report
- `GET /api/Transactions/{transactionId}/documents` - List linked documents
- `POST /api/Transactions/{transactionId}/documents` - Link a document
- `DELETE /api/Transactions/{transactionId}/documents/{documentId}` - Unlink a document

### Documents
- `GET /api/Documents/GetDocuments?yearMonth={yyyy-MM}` - Get documents
- `GET /api/Documents/GetDocument/{documentId}` - Get a document
- `POST /api/Documents/AddDocument` - Create document
- `POST /api/Documents/UpdateDocument` - Update document
- `DELETE /api/Documents/DeleteDocument/{id}` - Delete document
- `GET /api/Documents/DownloadDocument/{documentId}` - Download document file
- `GET /api/Documents/PreviewDocument/{documentId}` - Preview document
- `POST /api/Documents/SyncAllFolders` - Google Drive sync (all folders)
- `POST /api/Documents/SyncFiles/{yearMonth}` - Google Drive sync (one month)
- `POST /api/Documents/Parse/{documentId}` - Parse document with LlamaIndex
- `POST /api/Documents/ParseAll/{yearMonth}` - Parse all documents in a month
- `GET /api/Documents/FolderStructure` - Google Drive folder structure

### Accounts
- `GET /api/Accounts/GetAccounts` - Get all accounts
- `POST /api/Accounts/AddAccount` - Create account
- `POST /api/Accounts/UpdateAccount` - Update account
- `DELETE /api/Accounts/DeleteAccount/{id}` - Delete account

### Categories
- `GET /api/Categories` - Get all categories
- `GET /api/Categories/{id}` - Get a category
- `POST /api/Categories` - Create category
- `PUT /api/Categories/{id}` - Update category
- `DELETE /api/Categories/{id}` - Delete category

### Known Businesses
- `GET /api/KnownBusinesses` - Get all known businesses
- `GET /api/KnownBusinesses/{id}` - Get a known business
- `POST /api/KnownBusinesses` - Create known business
- `PUT /api/KnownBusinesses/{id}` - Update known business
- `DELETE /api/KnownBusinesses/{id}` - Delete known business

### Document Matching
- `GET /api/DocumentMatching/matches/{transactionId}` - Find matches for a transaction
- `POST /api/DocumentMatching/batch-matches` - Batch document matching
- `GET /api/DocumentMatching/configuration` - Get matching configuration

### Database
- `GET /api/DB/TestDB` - Test database connection
- `GET /api/DB/RunMigrations` - Run EF Core migrations

## UI Features

### Helix UI
- Helix design system components (buttons, inputs, selects, checkboxes)
- Helix app shell with theming
- Dialogs for edit operations
- German localization

### AG Grid Features
- Sorting and filtering
- Inline editing
- Custom cell renderers for buttons and actions
- German localization
- Helix grid theme

### Navigation
- Monthly navigation (Previous/Next)
- Account filter via query parameters
- File upload integration
- Report download

## 🔧 Configuration

### Matching Configuration
```csharp
public class MatchingConfiguration
{
    public double AmountWeight { get; set; } = 0.4;      // 40%
    public double DateWeight { get; set; } = 0.3;        // 30%
    public double VendorWeight { get; set; } = 0.2;      // 20%
    public double ReferenceWeight { get; set; } = 0.1;   // 10%
    
    public double MinimumMatchScore { get; set; } = 0.7; // 70%
    public int DateToleranceDays { get; set; } = 7;
    public double MinimumVendorSimilarity { get; set; } = 0.6;
    
    public double[] SkontoPercentages { get; set; } = { 1.0, 2.0, 3.0 };
}
```

## Development Guidelines

### Code Style
- C#: Standard Microsoft Conventions
- TypeScript: Angular style guide
- Standalone Components (no NgModules)
- New Angular Control Flow Syntax (`@if`, `@for`)

## Deployment

### Build and Test
- Reusable workflow `.github/workflows/build-and-test.yml`, called by both deploy workflows
- Builds the Angular client and the .NET solution, runs the .NET tests and the Playwright e2e tests
- Publishes `TaxFiler.Server` for `linux-x64` (the Angular build is copied into `wwwroot`) and uploads it as an artifact

### Azure Web Apps
- **Production**: `.github/workflows/azure-webapps-dotnet-core.yml` deploys to the `TaxFiler` web app on every push to `main` (or manually for any branch); deploys are queued, never run in parallel
- **Staging**: `.github/workflows/deploy-staging.yml` deploys to `taxfiler-staging` (https://taxfiler-staging.azurewebsites.net) on every push to `staging` (or manually for any branch); uses the GitHub environment `Staging` and a newer run cancels a running one
- Both sign in to Azure via OIDC (no stored passwords)
- Environment variables for production

### Integration Tests
- `.github/workflows/integration-tests.yml` runs only manually (needs Docker / Testcontainers)

### Docker Support
- `docker-compose.yml` provides a local PostgreSQL instance for development

## Additional Documentation

- **AGENTS.md**: Development notes and agent context
- **API Documentation**: Scalar API Reference at `/scalar/v1`
- **Database Migrations**: `TaxFiler.DB/Migrations/`

## 🔗 Links

- [Entity Framework Core Documentation](https://docs.microsoft.com/en-us/ef/core/)
- [Angular Documentation](https://angular.io/docs)
- [AG Grid Documentation](https://www.ag-grid.com/angular-data-grid/)
- [Helix UI (npm)](https://www.npmjs.com/package/@gravionlabs/helix-ui)
- [Scalar ASP.NET Core Integration](https://scalar.com/products/api-references/integrations/aspnetcore/integration)

