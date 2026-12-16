using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AngieCoffe.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Recomendaciones : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Recomendado",
                table: "PedidoDetalles",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Recomendado",
                table: "PedidoDetalles");
        }
    }
}
