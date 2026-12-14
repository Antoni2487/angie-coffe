using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Mesa> Mesas => Set<Mesa>();
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<Producto> Productos => Set<Producto>();
    public DbSet<Pedido> Pedidos => Set<Pedido>();
    public DbSet<PedidoDetalle> PedidoDetalles => Set<PedidoDetalle>();
    public DbSet<Valoracion> Valoraciones => Set<Valoracion>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Mesa>(e =>
        {
            e.Property(x => x.Codigo).HasMaxLength(32);
            e.HasIndex(x => x.Codigo).IsUnique();
            e.HasIndex(x => x.Numero).IsUnique();
        });

        b.Entity<Categoria>(e =>
        {
            e.Property(x => x.NombreEs).HasMaxLength(80);
            e.Property(x => x.NombreEn).HasMaxLength(80);
        });

        b.Entity<Producto>(e =>
        {
            e.Property(x => x.NombreEs).HasMaxLength(100);
            e.Property(x => x.NombreEn).HasMaxLength(100);
            e.Property(x => x.DescripcionEs).HasMaxLength(300);
            e.Property(x => x.DescripcionEn).HasMaxLength(300);
            e.Property(x => x.ImagenUrl).HasMaxLength(500);
            e.Property(x => x.Precio).HasPrecision(10, 2);
        });

        b.Entity<Pedido>(e =>
        {
            e.Property(x => x.Estado).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Total).HasPrecision(10, 2);
            e.Property(x => x.Nota).HasMaxLength(200);
            e.Property(x => x.Idioma).HasMaxLength(2);
            e.Property(x => x.TokenSeguimiento).HasMaxLength(64);
            e.Property(x => x.Version).IsRowVersion();
            e.Property(x => x.MetodoPago).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(x => x.CreadoEn);
            e.HasIndex(x => x.Estado);
            e.HasMany(x => x.Detalles).WithOne().HasForeignKey(d => d.PedidoId);
            e.HasOne(x => x.Valoracion).WithOne().HasForeignKey<Valoracion>(v => v.PedidoId);
        });

        b.Entity<PedidoDetalle>(e =>
        {
            e.Property(x => x.PrecioUnitario).HasPrecision(10, 2);
            e.Property(x => x.Subtotal).HasPrecision(10, 2);
            e.HasOne(x => x.Producto).WithMany().HasForeignKey(x => x.ProductoId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Valoracion>(e =>
        {
            e.Property(x => x.Comentario).HasMaxLength(500);
            e.HasIndex(x => x.PedidoId).IsUnique();
        });
    }
}
