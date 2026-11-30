using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace TaxFiler.DB.Model;

public class KnownBusinessOperation
{
    [Key]
    public int Id { get; set; }

    [ForeignKey(nameof(KnownBusiness))]
    public int KnownBusinessId { get; set; }

    public KnownBusiness KnownBusiness { get; set; } = null!;

    public KnownBusinessOperationType OperationType { get; set; }
}
