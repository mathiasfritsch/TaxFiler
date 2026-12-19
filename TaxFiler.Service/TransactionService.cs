using System.Globalization;
using System.Text;
using ClosedXML.Excel;
using CsvHelper;
using FluentResults;
using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;
using TaxFiler.DB.Model;
using TaxFiler.Model.Csv;
using modelDto = TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public class TransactionService(
    TaxFilerContext taxFilerContext,
    IDocumentMatchingService documentMatchingService,
    MatchingConfiguration? matchingConfiguration = null) : ITransactionService
{
    /// <summary>
    /// Minimum match score a candidate needs to be assigned automatically.
    /// </summary>
    public const double AutoAssignThreshold = 0.5;

    /// <summary>
    /// Value written to <see cref="TransactionDocument.AssignedBy"/> and
    /// <see cref="DocumentAssignmentDecision.Method"/> for automatic assignments.
    /// </summary>
    public const string AutoAssignMethod = "AutoAssign";

    private readonly MatchingConfiguration _matchingConfiguration = matchingConfiguration ?? new MatchingConfiguration();

    public IEnumerable<TransactionDto> ParseTransactions(TextReader reader)
    {
        var options = new CsvReaderOptions
        {
            Separator = ';'
        };
        using var csv = CsvReader.Create(reader, options);
        var transactions = csv.GetRecords<TransactionDto>();

        var retVaue = transactions.Select(t => new TransactionDto
                                  {
                                      BookingDate = DateTime.SpecifyKind(t.BookingDate, DateTimeKind.Utc),
                                      SenderReceiver = t.SenderReceiver,
                                      CounterPartyBIC = t.CounterPartyBIC,
                                      CounterPartyIBAN = t.CounterPartyIBAN,
                                      Comment = t.Comment,
                                      Amount = t.Amount / 100
                                  }
                              ).ToArray();

        return retVaue;
    }

    public async Task<MemoryStream> CreateCsvFileAsync(DateOnly yearMonth)
    {
        var transactionReportDtos = await BuildReportAsync(yearMonth);

        var memoryStream = new MemoryStream();

        await using var writer = new StreamWriter(memoryStream, leaveOpen: true);

        await using var csv = CsvWriter.Create(writer);

        await csv.WriteRecordsAsync(transactionReportDtos);
        await writer.FlushAsync();

        return memoryStream;
    }

    public async Task<MemoryStream> CreateExcelFileAsync(DateOnly yearMonth)
    {
        var reportDtos = await BuildReportAsync(yearMonth);

        // "IsOutgoing" means money left the account, i.e. the statement shows a
        // payment to a supplier. In the USt-Voranmeldung template those rows sit
        // under "Eingangsrechnungen" (the "Rechnungseingang" documents).
        var incoming = reportDtos.Where(t => t.IsOutgoing).ToList();
        var outgoing = reportDtos.Where(t => !t.IsOutgoing).ToList();

        using var workbook = new XLWorkbook();
        var worksheet = workbook.Worksheets.Add("Zahlungen");

        SetColumnWidths(worksheet);

        var row = 1;
        row = WriteSection(worksheet, row, "Eingangsrechnungen", incoming);
        row = WriteSection(worksheet, row, "Ausgangsrechnungen / Gutschriften", outgoing);

        var memoryStream = new MemoryStream();
        workbook.SaveAs(memoryStream);
        memoryStream.Position = 0;

        return memoryStream;
    }

    private async Task<List<TranactionReportDto>> BuildReportAsync(DateOnly yearMonth)
    {
        var startOfMonth = new DateTime(yearMonth.Year, yearMonth.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var endOfMonth = new DateTime(yearMonth.Year, yearMonth.Month,
            DateTime.DaysInMonth(yearMonth.Year, yearMonth.Month), 0, 0, 0, DateTimeKind.Utc);

        var transactions = await taxFilerContext
            .Transactions.Include(t => t.TransactionDocuments).ThenInclude(td => td.Document)
            .Include(t => t.Account)
            .Include(t => t.Category)
            .Where(t => t.TransactionDateTime >= startOfMonth && t.TransactionDateTime <= endOfMonth
                                                              && (t.IsSalesTaxRelevant == true ||
                                                                  t.IsIncomeTaxRelevant == true))
            .OrderBy(t => t.TransactionDateTime)
            .ToListAsync();

        return transactions.Select
        (t => new TranactionReportDto
            {
                NetAmount = t.NetAmount ?? 0m,
                GrossAmount = t.GrossAmount,
                TaxAmount = t.TaxAmount ?? 0m,
                TaxRate = t.TaxRate ?? 0m,
                TransactionReference = t.TransactionReference,
                TransactionDateTime = t.TransactionDateTime,
                TransactionNote = t.TransactionNote,
                IsOutgoing = t.IsOutgoing,
                IsIncomeTaxRelevant = t.IsIncomeTaxRelevant ?? false,
                IsSalesTaxRelevant = t.IsSalesTaxRelevant ?? false,
                DocumentName = t.IsOutgoing
                    ? $"Rechnungseingang/{PrimaryDocument(t)?.Name}"
                    : $"Rechnungsausgang/{PrimaryDocument(t)?.Name}",
                SenderReceiver = t.SenderReceiver,
                AccountName = t.Account.Name,
                CategoryName = t.Category?.Name
            }
        ).ToList();
    }

    private const string DateFormat = "mm-dd-yy";
    private const string CurrencyFormat = "#,##0.00\\ \"€\"";

    private static readonly string[] ExcelHeaders =
    [
        "Buchungsdatum",
        "Auftraggeber/Empfänger",
        "Beschreibung",
        "Zahlungsbetrag",
        "Begleitende Dokumente",
        "Mwst Satz",
        "UST",
        "Kategorie",
        "Bemerkung",
        "Konto"
    ];

    private static void SetColumnWidths(IXLWorksheet worksheet)
    {
        worksheet.Column(1).Width = 32.55;
        worksheet.Column(2).Width = 36;
        worksheet.Column(3).Width = 113.78;
        worksheet.Column(4).Width = 43.44;
        worksheet.Column(5).Width = 87.78;
        worksheet.Column(6).Width = 10;
        worksheet.Column(7).Width = 21.22;
        worksheet.Column(8).Width = 44.55;
        worksheet.Column(9).Width = 40;
        worksheet.Column(10).Width = 13.44;
    }

    private static int WriteSection(IXLWorksheet worksheet, int startRow, string title,
        IReadOnlyList<TranactionReportDto> items)
    {
        var row = startRow;

        // Section title.
        worksheet.Cell(row, 1).Value = title;
        row++;

        // Header row (bold).
        for (var column = 0; column < ExcelHeaders.Length; column++)
        {
            var headerCell = worksheet.Cell(row, column + 1);
            headerCell.Value = ExcelHeaders[column];
            headerCell.Style.Font.Bold = true;
        }
        row++;

        // Data rows.
        var firstDataRow = row;
        foreach (var item in items)
        {
            worksheet.Cell(row, 1).Value = item.TransactionDateTime.Date;
            worksheet.Cell(row, 1).Style.NumberFormat.Format = DateFormat;
            worksheet.Cell(row, 2).Value = item.SenderReceiver;
            worksheet.Cell(row, 3).Value = item.TransactionNote;
            worksheet.Cell(row, 4).Value = item.GrossAmount;
            worksheet.Cell(row, 4).Style.NumberFormat.Format = CurrencyFormat;
            worksheet.Cell(row, 5).Value = item.DocumentName;
            worksheet.Cell(row, 6).Value = item.TaxRate;
            worksheet.Cell(row, 7).Value = item.TaxAmount;
            worksheet.Cell(row, 7).Style.NumberFormat.Format = CurrencyFormat;
            worksheet.Cell(row, 8).Value = item.CategoryName;
            // "Bemerkung" (column 9) remains available for manual notes.
            worksheet.Cell(row, 10).Value = item.AccountName;
            row++;
        }

        var lastDataRow = row - 1;

        // Sum row totals the UST column (G).
        worksheet.Cell(row, 6).Value = "Summe";
        var sumCell = worksheet.Cell(row, 7);
        if (items.Count > 0)
        {
            sumCell.FormulaA1 = $"SUM(G{firstDataRow}:G{lastDataRow})";
        }
        else
        {
            sumCell.Value = 0m;
        }

        sumCell.Style.NumberFormat.Format = CurrencyFormat;

        return row + 1;
    }


    public async Task AddTransactionsAsync(IEnumerable<TransactionDto> transactions)
    {
        try
        {
            var newTransactions = new List<Transaction>();

            foreach (var transaction in transactions)
            {
                if (taxFilerContext.Transactions.Any(t => t.TransactionDateTime == transaction.BookingDate
                                                          && t.Counterparty == transaction.CounterPartyIBAN
                                                          && t.TransactionNote == transaction.Comment
                                                          && t.GrossAmount == Math.Abs(transaction.Amount)))
                {
                    continue;
                }

                var transactionDb = transaction.ToTransaction();
                transactionDb.IsOutgoing = transactionDb.GrossAmount < 0;
                transactionDb.GrossAmount = Math.Abs(transactionDb.GrossAmount);

                newTransactions.Add(transactionDb);
            }

            if (newTransactions.Count > 0)
            {
                await ApplyBusinessOperationsAsync(newTransactions);

                foreach (var t in newTransactions)
                {
                    taxFilerContext.Transactions.Add(t);
                }
            }

            await taxFilerContext.SaveChangesAsync();
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }


    public async Task<modelDto.TransactionDto> AddTransactionAsync(modelDto.AddTransactionDto transactionDto)
    {
        var transaction = transactionDto.ToTransaction();

        taxFilerContext.Transactions.Add(transaction);
        await taxFilerContext.SaveChangesAsync();

        var created = await taxFilerContext.Transactions
            .Include(t => t.Account)
            .Include(t => t.Category)
            .SingleAsync(t => t.Id == transaction.Id);

        return created.TransactionDto();
    }

    public async Task DeleteTransactionAsync(int id)
    {
        var transaction = await taxFilerContext.Transactions.FindAsync(id);
        if (transaction != null)
        {
            // Remove the many-to-many links first so the transaction can be deleted
            // cleanly (the FK cascade also handles this at the database level).
            var links = await taxFilerContext.TransactionDocuments
                .Where(td => td.TransactionId == id)
                .ToListAsync();
            taxFilerContext.TransactionDocuments.RemoveRange(links);

            taxFilerContext.Transactions.Remove(transaction);
            await taxFilerContext.SaveChangesAsync();
        }
    }


    public async Task<IEnumerable<Model.Dto.TransactionDto>> GetTransactionsAsync(DateOnly yearMonth,
        int? accountId = null)
    {
        var query = taxFilerContext
            .Transactions
            .Include(t => t.TransactionDocuments).ThenInclude(td => td.Document)
            .Include(t => t.Account)
            .Include(t => t.Category)
            .Where(t => t.TransactionDateTime.Year == yearMonth.Year && t.TransactionDateTime.Month == yearMonth.Month);

        if (accountId.HasValue)
        {
            query = query.Where(t => t.AccountId == accountId.Value);
        }

        var transactions = await query.ToListAsync();
        return transactions.Select(t => t.TransactionDto()).ToList();
    }

    public async Task<modelDto.TransactionDto> GetTransactionAsync(int transactionId)
    {
        var transaction = await taxFilerContext.Transactions
            .Include(t => t.TransactionDocuments).ThenInclude(td => td.Document)
            .Include(a => a.Account)
            .Include(t => t.Category)
            .SingleAsync(t => t.Id == transactionId);
        return transaction.TransactionDto();
    }

    public async Task UpdateTransactionAsync(modelDto.UpdateTransactionDto updateTransactionDto)
    {
        var transaction = await taxFilerContext.Transactions.SingleAsync(t => t.Id == updateTransactionDto.Id);

        TransactionMapper.UpdateTransaction(transaction, updateTransactionDto);
        await taxFilerContext.SaveChangesAsync();
    }

    public async Task DeleteTransactionsAsync(DateTime yearMonth)
        => await taxFilerContext
            .Transactions
            .Where(t => t.TaxYear == yearMonth.Year && t.TaxMonth == yearMonth.Month)
            .ExecuteDeleteAsync();

    /// <inheritdoc />
    public async Task<Result<modelDto.TransactionDocumentDto>> AddDocumentToTransactionAsync(
        int transactionId,
        modelDto.AddDocumentToTransactionDto dto,
        CancellationToken cancellationToken = default)
    {
        var transaction = await taxFilerContext.Transactions
            .Include(t => t.TransactionDocuments)
            .FirstOrDefaultAsync(t => t.Id == transactionId, cancellationToken);

        if (transaction == null)
        {
            return Result.Fail($"Transaction {transactionId} not found");
        }

        var document = await taxFilerContext.Documents
            .FirstOrDefaultAsync(d => d.Id == dto.DocumentId, cancellationToken);

        if (document == null)
        {
            return Result.Fail($"Document {dto.DocumentId} not found");
        }

        if (transaction.TransactionDocuments.Any(td => td.DocumentId == dto.DocumentId))
        {
            return Result.Fail($"Document {dto.DocumentId} is already linked to transaction {transactionId}");
        }

        var existing = transaction.TransactionDocuments
            .OrderBy(td => td.Sequence)
            .ToList();

        var maxSequence = existing.Count == 0 ? 0 : existing.Max(td => td.Sequence);

        // Append by default. An explicit sequence is honored only when it sits beyond
        // the current end of the collection, which avoids renumbering collisions with
        // the per-transaction unique (TransactionId, Sequence) constraint.
        var sequence = dto.Sequence is > 0 && dto.Sequence > maxSequence
            ? dto.Sequence.Value
            : maxSequence + 1;

        var association = new TransactionDocument
        {
            TransactionId = transactionId,
            DocumentId = document.Id,
            Sequence = sequence,
            AssignedAt = DateTime.UtcNow,
            Notes = dto.Notes
        };

        taxFilerContext.TransactionDocuments.Add(association);

        // When the document becomes the primary (first) document, mirror its tax
        // data onto the transaction, matching the legacy single-document behavior.
        if (sequence == 1)
        {
            ApplyDocumentTaxData(transaction, document.SubTotal, document.TaxAmount, document.TaxRate, document.Skonto);
        }

        await taxFilerContext.SaveChangesAsync(cancellationToken);

        return Result.Ok(association.ToDto());
    }

    /// <inheritdoc />
    public async Task<Result> RemoveDocumentFromTransactionAsync(
        int transactionId,
        int documentId,
        CancellationToken cancellationToken = default)
    {
        var link = await taxFilerContext.TransactionDocuments
            .FirstOrDefaultAsync(td => td.TransactionId == transactionId && td.DocumentId == documentId, cancellationToken);

        if (link == null)
        {
            return Result.Fail($"Document {documentId} is not linked to transaction {transactionId}");
        }

        taxFilerContext.TransactionDocuments.Remove(link);
        await taxFilerContext.SaveChangesAsync(cancellationToken);

        return Result.Ok();
    }

    /// <inheritdoc />
    public async Task<IEnumerable<modelDto.TransactionDocumentDto>> GetTransactionDocumentsAsync(
        int transactionId,
        CancellationToken cancellationToken = default)
    {
        var links = await taxFilerContext.TransactionDocuments
            .Include(td => td.Document)
            .Where(td => td.TransactionId == transactionId)
            .OrderBy(td => td.Sequence)
            .ToListAsync(cancellationToken);

        return links.Select(td => td.ToDto()).ToList();
    }

    public async Task<IEnumerable<modelDto.DocumentAssignmentDecisionDto>> GetAssignmentDecisionsAsync(
        int transactionId,
        CancellationToken cancellationToken = default)
    {
        return await taxFilerContext.DocumentAssignmentDecisions
            .AsNoTracking()
            .Where(d => d.TransactionId == transactionId)
            .OrderByDescending(d => d.DecidedAt)
            .Select(d => new modelDto.DocumentAssignmentDecisionDto
            {
                Id = d.Id,
                TransactionId = d.TransactionId,
                DocumentId = d.DocumentId,
                DocumentName = d.Document.Name,
                DecidedAt = d.DecidedAt,
                Method = d.Method,
                FinalScore = d.FinalScore,
                WeightedScore = d.WeightedScore,
                BonusApplied = d.BonusApplied,
                AmountScore = d.AmountScore,
                DateScore = d.DateScore,
                VendorScore = d.VendorScore,
                ReferenceScore = d.ReferenceScore,
                AmountWeight = d.AmountWeight,
                DateWeight = d.DateWeight,
                VendorWeight = d.VendorWeight,
                ReferenceWeight = d.ReferenceWeight,
                BonusThreshold = d.BonusThreshold,
                BonusMultiplier = d.BonusMultiplier,
                AssignmentThreshold = d.AssignmentThreshold,
                CandidateCount = d.CandidateCount,
                RunnerUpDocumentId = d.RunnerUpDocumentId,
                RunnerUpScore = d.RunnerUpScore,
                TransactionGrossAmount = d.TransactionGrossAmount,
                TransactionDateTime = d.TransactionDateTime,
                TransactionCounterparty = d.TransactionCounterparty,
                TransactionSenderReceiver = d.TransactionSenderReceiver,
                TransactionReference = d.TransactionReference,
                DocumentTotal = d.DocumentTotal,
                DocumentSubTotal = d.DocumentSubTotal,
                DocumentSkonto = d.DocumentSkonto,
                DocumentInvoiceDate = d.DocumentInvoiceDate,
                DocumentInvoiceDateFromFolder = d.DocumentInvoiceDateFromFolder,
                DocumentVendorName = d.DocumentVendorName,
                DocumentInvoiceNumber = d.DocumentInvoiceNumber,
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<modelDto.AutoAssignResult> AutoAssignDocumentsAsync(DateOnly yearMonth, CancellationToken cancellationToken = default)
    {
        // 1. Query unmatched transactions for the month
        var unmatchedTransactions = await taxFilerContext.Transactions
            .Include(t => t.TransactionDocuments)
            .Where(t => t.TransactionDateTime.Year == yearMonth.Year 
                     && t.TransactionDateTime.Month == yearMonth.Month
                     && !t.TransactionDocuments.Any())
            .OrderBy(t => t.TransactionDateTime)
            .ToListAsync(cancellationToken);
        
        // 2. Use batch matching to get candidates for all transactions
        var matchesByTransaction = await documentMatchingService
            .BatchDocumentMatchesAsync(unmatchedTransactions, cancellationToken);
        
        // 3. Process each transaction and assign best match if score >= threshold
        var runId = Guid.NewGuid();
        int assignedCount = 0;
        int skippedCount = 0;
        var errors = new List<string>();
        
        foreach (var transaction in unmatchedTransactions)
        {
            if (cancellationToken.IsCancellationRequested)
                break;
                
            try
            {
                if (matchesByTransaction.TryGetValue(transaction.Id, out var matches))
                {
                    var candidates = matches.ToList();
                    var bestMatch = candidates.FirstOrDefault();
                    
                    if (bestMatch != null && bestMatch.MatchScore >= AutoAssignThreshold)
                    {
                        var document = bestMatch.Document;
                        var assignedAt = DateTime.UtcNow;
                        var association = new TransactionDocument
                        {
                            TransactionId = transaction.Id,
                            DocumentId = document.Id,
                            Sequence = 1,
                            AssignedAt = assignedAt,
                            AssignedBy = AutoAssignMethod
                        };
                        taxFilerContext.TransactionDocuments.Add(association);

                        // Persist how the decision was reached (scores, config, competition).
                        taxFilerContext.DocumentAssignmentDecisions.Add(
                            CreateAssignmentDecision(runId, assignedAt, transaction, bestMatch, candidates));

                        // Copy tax data from document to transaction (same logic as AddDocumentToTransactionAsync)
                        ApplyDocumentTaxData(transaction, document.SubTotal, document.TaxAmount, document.TaxRate, document.Skonto);
                        
                        assignedCount++;
                    }
                    else
                    {
                        skippedCount++;
                    }
                }
                else
                {
                    skippedCount++;
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Transaction {transaction.Id}: {ex.Message}");
                skippedCount++;
                // Continue processing remaining transactions
            }
        }
        
        // 4. Save all changes in a single transaction
        if (assignedCount > 0)
        {
            await taxFilerContext.SaveChangesAsync(cancellationToken);
        }
        
        // 5. Return summary
        return new modelDto.AutoAssignResult
        {
            TotalProcessed = unmatchedTransactions.Count,
            AssignedCount = assignedCount,
            SkippedCount = skippedCount,
            Errors = errors
        };
    }

    /// <summary>
    /// Builds the audit record explaining why <paramref name="bestMatch"/> was
    /// assigned to <paramref name="transaction"/>.
    /// </summary>
    private DocumentAssignmentDecision CreateAssignmentDecision(
        Guid runId,
        DateTime decidedAt,
        Transaction transaction,
        DocumentMatch bestMatch,
        IReadOnlyList<DocumentMatch> candidates)
    {
        var breakdown = bestMatch.ScoreBreakdown ?? new MatchScoreBreakdown();
        var document = bestMatch.Document;
        var runnerUp = candidates.Count > 1 ? candidates[1] : null;

        return new DocumentAssignmentDecision
        {
            TransactionId = transaction.Id,
            DocumentId = document.Id,
            RunId = runId,
            DecidedAt = decidedAt,
            Method = AutoAssignMethod,

            FinalScore = bestMatch.MatchScore,
            WeightedScore = breakdown.WeightedScore,
            BonusApplied = breakdown.BonusApplied,
            AmountScore = breakdown.AmountScore,
            DateScore = breakdown.DateScore,
            VendorScore = breakdown.VendorScore,
            ReferenceScore = breakdown.ReferenceScore,

            AmountWeight = _matchingConfiguration.AmountWeight,
            DateWeight = _matchingConfiguration.DateWeight,
            VendorWeight = _matchingConfiguration.VendorWeight,
            ReferenceWeight = _matchingConfiguration.ReferenceWeight,
            BonusThreshold = _matchingConfiguration.BonusThreshold,
            BonusMultiplier = _matchingConfiguration.BonusMultiplier,
            AssignmentThreshold = AutoAssignThreshold,

            CandidateCount = candidates.Count,
            RunnerUpDocumentId = runnerUp?.Document.Id,
            RunnerUpScore = runnerUp?.MatchScore,

            TransactionGrossAmount = transaction.GrossAmount,
            TransactionDateTime = transaction.TransactionDateTime,
            TransactionCounterparty = Truncate(transaction.Counterparty, 200),
            TransactionSenderReceiver = Truncate(transaction.SenderReceiver, 200),
            TransactionReference = Truncate(transaction.TransactionReference, 200),

            DocumentTotal = document.Total,
            DocumentSubTotal = document.SubTotal,
            DocumentSkonto = document.Skonto,
            DocumentInvoiceDate = document.InvoiceDate,
            DocumentInvoiceDateFromFolder = document.InvoiceDateFromFolder,
            DocumentVendorName = Truncate(document.VendorName, 200),
            DocumentInvoiceNumber = Truncate(document.InvoiceNumber, 100)
        };
    }

    private static string? Truncate(string? value, int maxLength)
        => value is { Length: > 0 } && value.Length > maxLength ? value[..maxLength] : value;

    /// <summary>
    /// Returns the first (primary) document linked to the transaction, or null.
    /// </summary>
    private static Document? PrimaryDocument(Transaction transaction)
    {
        return transaction.TransactionDocuments?
            .OrderBy(td => td.Sequence)
            .Select(td => td.Document)
            .FirstOrDefault();
    }

    /// <summary>
    /// Mirrors a document's tax-relevant fields onto the transaction, applying the
    /// Skonto discount when present. Mirrors the legacy single-document behavior.
    /// </summary>
    private static void ApplyDocumentTaxData(
        Transaction transaction,
        decimal? subTotal,
        decimal? taxAmount,
        decimal? taxRate,
        decimal? skonto)
    {
        if (skonto is > 0)
        {
            var netAmountSkonto = subTotal.GetValueOrDefault() *
                (100 - skonto.GetValueOrDefault()) / 100;

            transaction.NetAmount = Math.Round(netAmountSkonto, 2);
            transaction.TaxRate = taxRate.GetValueOrDefault();
            transaction.TaxAmount = transaction.GrossAmount - transaction.NetAmount;
        }
        else
        {
            transaction.NetAmount = subTotal.GetValueOrDefault();
            transaction.TaxAmount = taxAmount.GetValueOrDefault();
            transaction.TaxRate = taxRate.GetValueOrDefault();
        }
    }

    /// <summary>
    /// Loads all KnownBusiness rules and applies matching operations to the given
    /// transactions. A transaction matches a business when every non-null filter set
    /// on the business matches the corresponding transaction field (case-insensitive
    /// substring match). Matched operations set IsIncomeTaxRelevant and/or
    /// IsSalesTaxRelevant to true on the transaction.
    /// </summary>
    private async Task ApplyBusinessOperationsAsync(IEnumerable<Transaction> transactions)
    {
        var knownBusinesses = await taxFilerContext.KnownBusinesses
            .Include(b => b.Operations)
            .ToListAsync();

        if (knownBusinesses.Count == 0)
            return;

        foreach (var transaction in transactions)
        {
            foreach (var business in knownBusinesses)
            {
                if (MatchesBusiness(transaction, business))
                {
                    ApplyKnownBusinessOperations(transaction, business.Operations);
                }
            }
        }
    }

    /// <summary>
    /// Returns true when the transaction satisfies every non-null filter defined on
    /// the KnownBusiness (case-insensitive substring match).
    /// </summary>
    private static bool MatchesBusiness(Transaction transaction, KnownBusiness business)
    {
        if (business.TransactionSenderFilter != null &&
            !transaction.SenderReceiver.Contains(business.TransactionSenderFilter, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (business.TransactionCommentFilter != null &&
            !transaction.TransactionNote.Contains(business.TransactionCommentFilter, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return true;
    }

    /// <summary>
    /// Applies the given KnownBusiness operations to the transaction.
    /// </summary>
    private static void ApplyKnownBusinessOperations(Transaction transaction,
        IEnumerable<KnownBusinessOperation> operations)
    {
        foreach (var operation in operations)
        {
            switch (operation.OperationType)
            {
                case KnownBusinessOperationType.SetIncomeTaxRelevant:
                    transaction.IsIncomeTaxRelevant = true;
                    break;
                case KnownBusinessOperationType.SetSalesTaxRelevant:
                    transaction.IsSalesTaxRelevant = true;
                    break;
            }
        }
    }
}
