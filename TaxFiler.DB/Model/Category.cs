using System.ComponentModel.DataAnnotations;

namespace TaxFiler.DB.Model;

public class Category
{
    [Key]
    public int Id { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    public ICollection<Transaction> Transactions { get; set; } = new List<Transaction>();
}
