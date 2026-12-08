using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace WeddingPlanner.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class CatalogTextsAndSeoFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "UpdatedAt",
                table: "Vendors",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CategorySlug",
                table: "ContentPages",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SeoTitleEn",
                table: "ContentPages",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SeoTitleKa",
                table: "ContentPages",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CatalogTexts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Scope = table.Column<int>(type: "integer", nullable: false),
                    Key = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    IntroKa = table.Column<string>(type: "character varying(6000)", maxLength: 6000, nullable: true),
                    IntroEn = table.Column<string>(type: "character varying(6000)", maxLength: 6000, nullable: true),
                    SeoTitleKa = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    SeoTitleEn = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    MetaDescriptionKa = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: true),
                    MetaDescriptionEn = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: true),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Faqs = table.Column<string>(type: "jsonb", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CatalogTexts", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ContentPages_CategorySlug",
                table: "ContentPages",
                column: "CategorySlug");

            migrationBuilder.CreateIndex(
                name: "IX_CatalogTexts_Scope_Key",
                table: "CatalogTexts",
                columns: new[] { "Scope", "Key" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CatalogTexts");

            migrationBuilder.DropIndex(
                name: "IX_ContentPages_CategorySlug",
                table: "ContentPages");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "Vendors");

            migrationBuilder.DropColumn(
                name: "CategorySlug",
                table: "ContentPages");

            migrationBuilder.DropColumn(
                name: "SeoTitleEn",
                table: "ContentPages");

            migrationBuilder.DropColumn(
                name: "SeoTitleKa",
                table: "ContentPages");
        }
    }
}
