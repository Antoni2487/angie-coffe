using AngieCoffe.Api.Domain;
using AngieCoffe.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Data;

/// <summary>Datos iniciales: solo se insertan si las tablas están vacías.</summary>
public static class Seed
{
    public static async Task EjecutarAsync(AppDbContext db, CancellationToken ct = default)
    {
        if (!await db.Mesas.AnyAsync(ct))
        {
            for (var n = 1; n <= 6; n++)
                db.Mesas.Add(new Mesa { Numero = n, Codigo = Seguridad.CodigoAleatorio(8), Activa = true });
        }

        if (!await db.Categorias.AnyAsync(ct))
            db.Categorias.AddRange(Carta());

        await db.SaveChangesAsync(ct);
    }

    private static Categoria Cat(int orden, string es, string en, params Producto[] productos) =>
        new() { Orden = orden, NombreEs = es, NombreEn = en, Productos = [.. productos] };

    private static Producto P(string es, string en, decimal precio, string descEs, string descEn) =>
        new() { NombreEs = es, NombreEn = en, Precio = precio, DescripcionEs = descEs, DescripcionEn = descEn, Disponible = true };

    private static IEnumerable<Categoria> Carta() =>
    [
        Cat(1, "Cafés", "Coffee",
            P("Espresso", "Espresso", 6.00m, "Shot intenso de café peruano de altura.", "Intense shot of Peruvian high-altitude coffee."),
            P("Americano", "Americano", 7.00m, "Espresso alargado con agua caliente.", "Espresso lengthened with hot water."),
            P("Capuccino", "Cappuccino", 9.00m, "Espresso, leche vaporizada y espuma cremosa.", "Espresso, steamed milk and creamy foam."),
            P("Latte de vainilla", "Vanilla latte", 11.00m, "Latte suave con jarabe de vainilla.", "Smooth latte with vanilla syrup.")),
        Cat(2, "Bebidas frías", "Cold drinks",
            P("Frappé de café", "Coffee frappé", 13.00m, "Café helado batido con leche y crema.", "Blended iced coffee with milk and cream."),
            P("Cold brew", "Cold brew", 10.00m, "Café infusionado en frío por 18 horas.", "Coffee steeped cold for 18 hours."),
            P("Limonada de hierbabuena", "Mint lemonade", 8.00m, "Limón fresco, hierbabuena y hielo.", "Fresh lime, mint and ice."),
            P("Chicha morada", "Purple corn drink", 6.00m, "Bebida tradicional de maíz morado.", "Traditional Peruvian purple corn drink.")),
        Cat(3, "Postres", "Desserts",
            P("Brownie", "Brownie", 7.50m, "Brownie de chocolate con nueces.", "Chocolate brownie with walnuts."),
            P("Cheesecake de maracuyá", "Passion fruit cheesecake", 12.00m, "Cheesecake cremoso con salsa de maracuyá.", "Creamy cheesecake with passion fruit sauce."),
            P("Alfajor", "Alfajor", 4.50m, "Galleta rellena de manjar blanco.", "Shortbread cookie filled with dulce de leche."),
            P("Torta de chocolate", "Chocolate cake", 10.00m, "Tajada de torta húmeda de chocolate.", "Slice of moist chocolate cake.")),
        Cat(4, "Salados", "Savory",
            P("Empanada de carne", "Beef empanada", 7.00m, "Masa horneada rellena de carne sazonada.", "Baked pastry filled with seasoned beef."),
            P("Sándwich de pollo", "Chicken sandwich", 14.00m, "Pollo deshilachado, lechuga y mayonesa casera.", "Shredded chicken, lettuce and homemade mayo."),
            P("Triple", "Triple sandwich", 12.00m, "Palta, tomate y huevo en pan de molde.", "Avocado, tomato and egg on sliced bread."),
            P("Croissant de jamón y queso", "Ham & cheese croissant", 16.00m, "Croissant de mantequilla gratinado.", "Toasted butter croissant.")),
    ];
}
