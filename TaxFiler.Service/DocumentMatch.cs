using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

/// <summary>
/// Represents a document match result with confidence score and detailed breakdown.
/// </summary>
public class DocumentMatch
{
    /// <summary>
    /// The matched document.
    /// </summary>
    public DocumentDto Document { get; set; } = null!;
    
    /// <summary>
    /// Overall match confidence score (0.0 to 1.0).
    /// </summary>
    public double MatchScore { get; set; }
    
    /// <summary>
    /// Detailed breakdown of how the match score was calculated.
    /// </summary>
    public MatchScoreBreakdown ScoreBreakdown { get; set; } = null!;
}

/// <summary>
/// Detailed breakdown of match score components.
/// </summary>
public class MatchScoreBreakdown
{
    /// <summary>
    /// Score based on amount similarity (0.0 to 1.0).
    /// </summary>
    public double AmountScore { get; set; }
    
    /// <summary>
    /// Score based on date proximity (0.0 to 1.0).
    /// </summary>
    public double DateScore { get; set; }
    
    /// <summary>
    /// Score based on vendor/counterparty matching (0.0 to 1.0).
    /// </summary>
    public double VendorScore { get; set; }
    
    /// <summary>
    /// Score based on reference number matching (0.0 to 1.0).
    /// </summary>
    public double ReferenceScore { get; set; }
    
    /// <summary>
    /// Weighted composite score before the bonus multiplier is applied.
    /// </summary>
    public double WeightedScore { get; set; }

    /// <summary>
    /// True when at least one criterion exceeded the bonus threshold.
    /// </summary>
    public bool BonusApplied { get; set; }

    /// <summary>
    /// Final composite score after applying weights and bonuses (0.0 to 1.0).
    /// </summary>
    public double CompositeScore { get; set; }
}