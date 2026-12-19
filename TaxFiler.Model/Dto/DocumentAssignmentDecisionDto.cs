namespace TaxFiler.Model.Dto;

/// <summary>
/// Explains why a document was automatically assigned to a transaction.
/// </summary>
public class DocumentAssignmentDecisionDto
{
    public int Id { get; set; }
    public int TransactionId { get; set; }
    public int DocumentId { get; set; }
    public string? DocumentName { get; set; }
    public DateTime DecidedAt { get; set; }
    public string Method { get; set; } = string.Empty;

    public double FinalScore { get; set; }
    public double WeightedScore { get; set; }
    public bool BonusApplied { get; set; }
    public double AmountScore { get; set; }
    public double DateScore { get; set; }
    public double VendorScore { get; set; }
    public double ReferenceScore { get; set; }

    public double AmountWeight { get; set; }
    public double DateWeight { get; set; }
    public double VendorWeight { get; set; }
    public double ReferenceWeight { get; set; }
    public double BonusThreshold { get; set; }
    public double BonusMultiplier { get; set; }
    public double AssignmentThreshold { get; set; }

    public int CandidateCount { get; set; }
    public int? RunnerUpDocumentId { get; set; }
    public double? RunnerUpScore { get; set; }

    public decimal TransactionGrossAmount { get; set; }
    public DateTime TransactionDateTime { get; set; }
    public string? TransactionCounterparty { get; set; }
    public string? TransactionSenderReceiver { get; set; }
    public string? TransactionReference { get; set; }

    public decimal? DocumentTotal { get; set; }
    public decimal? DocumentSubTotal { get; set; }
    public decimal? DocumentSkonto { get; set; }
    public DateOnly? DocumentInvoiceDate { get; set; }
    public DateOnly? DocumentInvoiceDateFromFolder { get; set; }
    public string? DocumentVendorName { get; set; }
    public string? DocumentInvoiceNumber { get; set; }
}
