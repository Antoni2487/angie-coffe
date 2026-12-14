using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AngieCoffe.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Carta : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Archivado",
                table: "Productos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "Archivada",
                table: "Categorias",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Archivado",
                table: "Productos");

            migrationBuilder.DropColumn(
                name: "Archivada",
                table: "Categorias");
        }
    }
}
