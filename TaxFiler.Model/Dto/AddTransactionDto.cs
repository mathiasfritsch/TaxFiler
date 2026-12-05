namespace TaxFiler.Model.Dto;

public class AddTransactionDto
{
    public int AccountId { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal? NetAmount { get; set; }
    public decimal? TaxAmount { get; set; }
    public decimal? TaxRate { get; set; }
    public string Counterparty { get; set; } = string.Empty;
    public string SenderReceiver { get; set; } = string.Empty;
    public string TransactionNote { get; set; } = string.Empty;
    public string TransactionReference { get; set; } = string.Empty;
    public DateOnly TransactionDateTime { get; set; }
    public bool IsOutgoing { get; set; }
    public bool IsIncomeTaxRelevant { get; set; }
    public bool IsSalesTaxRelevant { get; set; }
    public int? CategoryId { get; set; }
}
