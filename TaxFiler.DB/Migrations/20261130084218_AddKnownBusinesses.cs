using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TaxFiler.DB.Migrations;

/// <inheritdoc />
public partial class _20261130084218_AddKnownBusinesses : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "KnownBusinesses",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                TransactionSenderFilter = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                TransactionCommentFilter = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                DocumentNameFilter = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_KnownBusinesses", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "KnownBusinessOperations",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                KnownBusinessId = table.Column<int>(type: "integer", nullable: false),
                OperationType = table.Column<string>(type: "text", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_KnownBusinessOperations", x => x.Id);
                table.ForeignKey(
                    name: "FK_KnownBusinessOperations_KnownBusinesses_KnownBusinessId",
                    column: x => x.KnownBusinessId,
                    principalTable: "KnownBusinesses",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_KnownBusinessOperations_KnownBusinessId",
            table: "KnownBusinessOperations",
            column: "KnownBusinessId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "KnownBusinessOperations");

        migrationBuilder.DropTable(
            name: "KnownBusinesses");
    }
}
