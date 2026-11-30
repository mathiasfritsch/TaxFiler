using System.ComponentModel.DataAnnotations;

namespace TaxFiler.DB.Model;

public class KnownBusiness
{
    [Key]
    public int Id { get; set; }

    [Required]
    [MaxLength(200)]
    public required string Name { get; set; }

    [MaxLength(200)]
    public string? TransactionSenderFilter { get; set; }

    [MaxLength(200)]
    public string? TransactionCommentFilter { get; set; }

    [MaxLength(200)]
    public string? DocumentNameFilter { get; set; }

    public ICollection<KnownBusinessOperation> Operations { get; set; } = new List<KnownBusinessOperation>();
}
