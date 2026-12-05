using TaxFiler.DB.Model;
using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public static class TransactionMapper
{
    private const int MaxStringLength = 200;
    
    /// <summary>
    /// Truncates a string to the specified maximum length.
    /// </summary>
    private static string Truncate(string? value, int maxLength = MaxStringLength)
    {
        if (string.IsNullOrEmpty(value))
            return string.Empty;
        
        return value.Length <= maxLength ? value : value.Substring(0, maxLength);
    }
    
    public static Transaction ToTransaction(this TaxFiler.Model.Csv.TransactionDto transaction) =>
        new()
        {
            AccountId = 1,
            GrossAmount = transaction.Amount,
            SenderReceiver = Truncate(transaction.SenderReceiver),
            Counterparty = Truncate(transaction.CounterPartyIBAN),
            TransactionNote = Truncate(transaction.Comment),
            TransactionDateTime = DateTime.SpecifyKind(transaction.BookingDate, DateTimeKind.Utc),
            IsOutgoing = transaction.Amount < 0,
            IsIncomeTaxRelevant = false,
            IsSalesTaxRelevant = false
        };

    public static Transaction ToTransaction(this AddTransactionDto dto) =>
        new()
        {
            AccountId = dto.AccountId,
            GrossAmount = dto.GrossAmount,
            NetAmount = dto.NetAmount,
            TaxAmount = dto.TaxAmount,
            TaxRate = dto.TaxRate,
            SenderReceiver = Truncate(dto.SenderReceiver),
            Counterparty = Truncate(dto.Counterparty),
            TransactionNote = Truncate(dto.TransactionNote),
            TransactionReference = Truncate(dto.TransactionReference),
            TransactionDateTime = new DateTime(
                dto.TransactionDateTime.Year,
                dto.TransactionDateTime.Month,
                dto.TransactionDateTime.Day,
                0,
                0,
                0,
                DateTimeKind.Utc),
            IsOutgoing = dto.IsOutgoing,
            IsIncomeTaxRelevant = dto.IsIncomeTaxRelevant,
            IsSalesTaxRelevant = dto.IsSalesTaxRelevant,
            CategoryId = dto.CategoryId,
            TaxMonth = dto.TransactionDateTime.Month,
            TaxYear = dto.TransactionDateTime.Year
        };
    
    public static TransactionDto TransactionDto(this Transaction transaction)
    {
        var documents = transaction.TransactionDocuments?
            .OrderBy(td => td.Sequence)
            .Select(td => td.ToDto())
            .ToList() ?? new List<TransactionDocumentDto>();

        var primaryDocument = documents.FirstOrDefault()?.Document;

        return new TransactionDto
        {
            Id = transaction.Id,
            NetAmount = transaction.NetAmount ?? 0,
            GrossAmount = transaction.GrossAmount,
            TaxAmount = transaction.TaxAmount ?? 0,
            TaxRate = transaction.TaxRate ?? 0,
            Counterparty = transaction.Counterparty,
            TransactionNote = transaction.TransactionNote,
            TransactionReference = transaction.TransactionReference,
            TransactionDateTime = DateOnly.FromDateTime(transaction.TransactionDateTime),
            IsSalesTaxRelevant = transaction.IsSalesTaxRelevant ?? false,
            IsOutgoing = transaction.IsOutgoing,
            IsIncomeTaxRelevant = transaction.IsIncomeTaxRelevant ?? false,
            SenderReceiver = transaction.SenderReceiver,
            AccountId = transaction.AccountId,
            AccountName = transaction.Account.Name,
            IsTaxMismatch = CalculateTaxMismatch(transaction),
            IsTaxMismatchConfirmed = transaction.IsTaxMismatchConfirmed,
            CategoryId = transaction.CategoryId,
            CategoryName = transaction.Category?.Name,
            Documents = documents,
            DocumentIds = documents.Select(d => d.DocumentId).ToList(),
            DocumentId = documents.FirstOrDefault()?.DocumentId,
            Document = primaryDocument
        };
    }

    public static TransactionDocumentDto ToDto(this TransactionDocument link) =>
        new()
        {
            Id = link.Id,
            TransactionId = link.TransactionId,
            DocumentId = link.DocumentId,
            Document = link.Document?.ToDto(),
            Sequence = link.Sequence,
            AssignedAt = link.AssignedAt,
            AssignedBy = link.AssignedBy,
            Notes = link.Notes
        };
    
    /// <summary>
    /// Calculates whether the tax amount matches the expected value based on the tax rate and gross amount.
    /// Returns true if there's a mismatch (i.e., the tax calculation is incorrect) AND it hasn't been confirmed.
    /// </summary>
    private static bool CalculateTaxMismatch(Transaction transaction)
    {
        // If the mismatch has been confirmed by the user, don't show it as an error
        if (transaction.IsTaxMismatchConfirmed)
        {
            return false;
        }
        
        // Skip validation if any required values are missing or zero
        if (!transaction.TaxAmount.HasValue || transaction.TaxAmount.Value == 0 ||
            !transaction.TaxRate.HasValue || transaction.TaxRate.Value == 0 ||
            transaction.GrossAmount == 0)
        {
            return false;
        }

        var taxRate = transaction.TaxRate.Value;
        var taxAmount = transaction.TaxAmount.Value;
        var grossAmount = transaction.GrossAmount;

        // Calculate expected tax amount from gross amount and tax rate
        // Formula: TaxAmount = GrossAmount * TaxRate / (100 + TaxRate)
        // This is because GrossAmount = NetAmount + TaxAmount and TaxAmount = NetAmount * TaxRate / 100
        var expectedTaxAmount = grossAmount * taxRate / (100 + taxRate);
        
        // Use a small tolerance (0.02) for rounding differences
        var tolerance = 0.02m;
        var difference = Math.Abs(taxAmount - expectedTaxAmount);
        
        return difference > tolerance;
    }

    public static void UpdateTransaction( Transaction transaction, UpdateTransactionDto transactionDto)
    {
        transaction.IsIncomeTaxRelevant = transactionDto.IsIncomeTaxRelevant;
        transaction.IsOutgoing  = transactionDto.IsOutgoing;
        transaction.IsSalesTaxRelevant = transactionDto.IsSalesTaxRelevant;
        transaction.NetAmount = transactionDto.NetAmount;
        transaction.TaxAmount = transactionDto.TaxAmount;
        transaction.TaxRate = transactionDto.TaxRate;
        transaction.TransactionDateTime = new DateTime(
            transactionDto.TransactionDateTime.Year,
            transactionDto.TransactionDateTime.Month,
            transactionDto.TransactionDateTime.Day,
            0,
            0,
            0,
            DateTimeKind.Utc);
        transaction.TransactionNote = Truncate(transactionDto.TransactionNote);
        transaction.TransactionReference = Truncate(transactionDto.TransactionReference);
        transaction.Counterparty = Truncate(transactionDto.Counterparty);
        transaction.SenderReceiver = Truncate(transactionDto.SenderReceiver);
        transaction.AccountId = transactionDto.AccountId ?? transaction.AccountId;
        transaction.IsTaxMismatchConfirmed = transactionDto.IsTaxMismatchConfirmed;
        transaction.CategoryId = transactionDto.CategoryId;
    }
}
