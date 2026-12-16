using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TaxFiler.DB.Migrations;

/// <inheritdoc />
public partial class _20261215213135_AddDocumentAssignmentDecisions : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "DocumentAssignmentDecisions",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                TransactionId = table.Column<int>(type: "integer", nullable: false),
                DocumentId = table.Column<int>(type: "integer", nullable: false),
                RunId = table.Column<Guid>(type: "uuid", nullable: false),
                DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                Method = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                FinalScore = table.Column<double>(type: "double precision", nullable: false),
                WeightedScore = table.Column<double>(type: "double precision", nullable: false),
                BonusApplied = table.Column<bool>(type: "boolean", nullable: false),
                AmountScore = table.Column<double>(type: "double precision", nullable: false),
                DateScore = table.Column<double>(type: "double precision", nullable: false),
                VendorScore = table.Column<double>(type: "double precision", nullable: false),
                ReferenceScore = table.Column<double>(type: "double precision", nullable: false),
                AmountWeight = table.Column<double>(type: "double precision", nullable: false),
                DateWeight = table.Column<double>(type: "double precision", nullable: false),
                VendorWeight = table.Column<double>(type: "double precision", nullable: false),
                ReferenceWeight = table.Column<double>(type: "double precision", nullable: false),
                BonusThreshold = table.Column<double>(type: "double precision", nullable: false),
                BonusMultiplier = table.Column<double>(type: "double precision", nullable: false),
                AssignmentThreshold = table.Column<double>(type: "double precision", nullable: false),
                CandidateCount = table.Column<int>(type: "integer", nullable: false),
                RunnerUpDocumentId = table.Column<int>(type: "integer", nullable: true),
                RunnerUpScore = table.Column<double>(type: "double precision", nullable: true),
                TransactionGrossAmount = table.Column<decimal>(type: "numeric", nullable: false),
                TransactionDateTime = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                TransactionCounterparty = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                TransactionSenderReceiver = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                TransactionReference = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                DocumentTotal = table.Column<decimal>(type: "numeric", nullable: true),
                DocumentSubTotal = table.Column<decimal>(type: "numeric", nullable: true),
                DocumentSkonto = table.Column<decimal>(type: "numeric", nullable: true),
                DocumentInvoiceDate = table.Column<DateOnly>(type: "date", nullable: true),
                DocumentInvoiceDateFromFolder = table.Column<DateOnly>(type: "date", nullable: true),
                DocumentVendorName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                DocumentInvoiceNumber = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_DocumentAssignmentDecisions", x => x.Id);
                table.ForeignKey(
                    name: "FK_DocumentAssignmentDecisions_Documents_DocumentId",
                    column: x => x.DocumentId,
                    principalTable: "Documents",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_DocumentAssignmentDecisions_Transactions_TransactionId",
                    column: x => x.TransactionId,
                    principalTable: "Transactions",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_DocumentAssignmentDecisions_DocumentId",
            table: "DocumentAssignmentDecisions",
            column: "DocumentId");

        migrationBuilder.CreateIndex(
            name: "IX_DocumentAssignmentDecisions_RunId",
            table: "DocumentAssignmentDecisions",
            column: "RunId");

        migrationBuilder.CreateIndex(
            name: "IX_DocumentAssignmentDecisions_TransactionId",
            table: "DocumentAssignmentDecisions",
            column: "TransactionId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "DocumentAssignmentDecisions");
    }
}
