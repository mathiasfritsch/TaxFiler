using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace TaxFiler.DB.Model;

/// <summary>
/// Audit record describing how an automatic document assignment was decided.
/// One row is written for every document that the auto-assign process links to a
/// transaction. The record is intentionally decoupled from
/// <see cref="TransactionDocument"/> so that it survives when the link is later
/// removed by the user; such "rejected" assignments are valuable feedback for
/// improving the matching algorithm.
/// </summary>
public class DocumentAssignmentDecision
{
    [Key]
    public int Id { get; set; }

    [ForeignKey(nameof(Transaction))]
    public int TransactionId { get; set; }
    public Transaction Transaction { get; set; } = null!;

    [ForeignKey(nameof(Document))]
    public int DocumentId { get; set; }
    public Document Document { get; set; } = null!;

    /// <summary>
    /// Groups all decisions made by a single auto-assign run.
    /// </summary>
    public Guid RunId { get; set; }

    public DateTime DecidedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// How the assignment was made, e.g. "AutoAssign".
    /// </summary>
    [MaxLength(50)]
    public string Method { get; set; } = "AutoAssign";

    // ---- Scores -------------------------------------------------------------

    /// <summary>Final score (weighted, bonus applied, clamped to 0..1).</summary>
    public double FinalScore { get; set; }

    /// <summary>Weighted composite score before the bonus multiplier.</summary>
    public double WeightedScore { get; set; }

    /// <summary>True when a criterion exceeded the bonus threshold.</summary>
    public bool BonusApplied { get; set; }

    public double AmountScore { get; set; }
    public double DateScore { get; set; }
    public double VendorScore { get; set; }
    public double ReferenceScore { get; set; }

    // ---- Configuration in effect --------------------------------------------

    public double AmountWeight { get; set; }
    public double DateWeight { get; set; }
    public double VendorWeight { get; set; }
    public double ReferenceWeight { get; set; }
    public double BonusThreshold { get; set; }
    public double BonusMultiplier { get; set; }

    /// <summary>Minimum score a candidate needed to be assigned automatically.</summary>
    public double AssignmentThreshold { get; set; }

    // ---- Competition ----------------------------------------------------------

    /// <summary>Number of candidate documents that passed the minimum match score.</summary>
    public int CandidateCount { get; set; }

    /// <summary>Second-best candidate, if any (no FK: kept even if that document is deleted).</summary>
    public int? RunnerUpDocumentId { get; set; }

    public double? RunnerUpScore { get; set; }

    // ---- Snapshot of the compared values --------------------------------------

    public decimal TransactionGrossAmount { get; set; }
    public DateTime TransactionDateTime { get; set; }

    [MaxLength(200)]
    public string? TransactionCounterparty { get; set; }

    [MaxLength(200)]
    public string? TransactionSenderReceiver { get; set; }

    [MaxLength(200)]
    public string? TransactionReference { get; set; }

    public decimal? DocumentTotal { get; set; }
    public decimal? DocumentSubTotal { get; set; }
    public decimal? DocumentSkonto { get; set; }
    public DateOnly? DocumentInvoiceDate { get; set; }
    public DateOnly? DocumentInvoiceDateFromFolder { get; set; }

    [MaxLength(200)]
    public string? DocumentVendorName { get; set; }

    [MaxLength(100)]
    public string? DocumentInvoiceNumber { get; set; }
}
