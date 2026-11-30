namespace TaxFiler.Model.Dto;

public class KnownBusinessDto
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string? TransactionSenderFilter { get; set; }
    public string? TransactionCommentFilter { get; set; }
    public string? DocumentNameFilter { get; set; }
    public IReadOnlyList<KnownBusinessOperationDto> Operations { get; set; } = new List<KnownBusinessOperationDto>();
}
