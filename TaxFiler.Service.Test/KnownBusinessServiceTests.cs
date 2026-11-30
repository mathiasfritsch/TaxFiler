using TaxFiler.DB.Model;
using TaxFiler.Model.Dto;

namespace TaxFiler.Service.Test;

[TestFixture]
public class KnownBusinessServiceTests
{
    private TestTaxFilerContext _context;
    private KnownBusinessService _service;

    [SetUp]
    public void SetUp()
    {
        _context = new TestTaxFilerContext();
        _service = new KnownBusinessService(_context);
    }

    [TearDown]
    public void TearDown()
    {
        _context.Dispose();
    }

    [Test]
    public async Task GetKnownBusinessesAsync_Empty_ReturnsEmptyList()
    {
        var result = await _service.GetKnownBusinessesAsync();

        Assert.That(result, Is.Empty);
    }

    [Test]
    public async Task AddKnownBusinessAsync_ValidDto_PersistsAndReturnsWithId()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Testfirma GmbH",
            TransactionSenderFilter = "Testfirma",
            TransactionCommentFilter = null,
            DocumentNameFilter = "Rechnung Testfirma",
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetSalesTaxRelevant" }
            }
        };

        var created = await _service.AddKnownBusinessAsync(dto);

        Assert.That(created.Id, Is.GreaterThan(0));
        Assert.That(created.Name, Is.EqualTo("Testfirma GmbH"));
        Assert.That(created.TransactionSenderFilter, Is.EqualTo("Testfirma"));
        Assert.That(created.DocumentNameFilter, Is.EqualTo("Rechnung Testfirma"));
        Assert.That(created.Operations, Has.Count.EqualTo(1));
        Assert.That(created.Operations[0].OperationType, Is.EqualTo("SetSalesTaxRelevant"));
    }

    [Test]
    public async Task GetKnownBusinessesAsync_AfterAdd_ReturnsBusiness()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Lieferant AG",
            TransactionSenderFilter = null,
            TransactionCommentFilter = "Miete",
            DocumentNameFilter = null,
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetIncomeTaxRelevant" }
            }
        };
        await _service.AddKnownBusinessAsync(dto);

        var businesses = (await _service.GetKnownBusinessesAsync()).ToList();

        Assert.That(businesses, Has.Count.EqualTo(1));
        Assert.That(businesses[0].Name, Is.EqualTo("Lieferant AG"));
        Assert.That(businesses[0].TransactionCommentFilter, Is.EqualTo("Miete"));
        Assert.That(businesses[0].Operations[0].OperationType, Is.EqualTo("SetIncomeTaxRelevant"));
    }

    [Test]
    public async Task GetKnownBusinessAsync_ExistingId_ReturnsBusiness()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Versicherung GmbH",
            Operations = new List<KnownBusinessOperationDto>()
        };
        var created = await _service.AddKnownBusinessAsync(dto);

        var fetched = await _service.GetKnownBusinessAsync(created.Id);

        Assert.That(fetched, Is.Not.Null);
        Assert.That(fetched!.Name, Is.EqualTo("Versicherung GmbH"));
    }

    [Test]
    public async Task GetKnownBusinessAsync_NonExistingId_ReturnsNull()
    {
        var result = await _service.GetKnownBusinessAsync(999);

        Assert.That(result, Is.Null);
    }

    [Test]
    public async Task UpdateKnownBusinessAsync_ChangesNameAndFilters()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Alter Name",
            TransactionSenderFilter = "alt",
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetSalesTaxRelevant" }
            }
        };
        var created = await _service.AddKnownBusinessAsync(dto);

        var updateDto = new KnownBusinessDto
        {
            Id = created.Id,
            Name = "Neuer Name",
            TransactionSenderFilter = "neu",
            TransactionCommentFilter = "Kommentar",
            DocumentNameFilter = null,
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetIncomeTaxRelevant" },
                new() { Id = 0, OperationType = "SetSalesTaxRelevant" }
            }
        };
        await _service.UpdateKnownBusinessAsync(updateDto);

        var updated = await _service.GetKnownBusinessAsync(created.Id);
        Assert.That(updated, Is.Not.Null);
        Assert.That(updated!.Name, Is.EqualTo("Neuer Name"));
        Assert.That(updated.TransactionSenderFilter, Is.EqualTo("neu"));
        Assert.That(updated.TransactionCommentFilter, Is.EqualTo("Kommentar"));
        Assert.That(updated.Operations, Has.Count.EqualTo(2));
    }

    [Test]
    public async Task DeleteKnownBusinessAsync_ExistingId_RemovesBusiness()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Zu löschendes Unternehmen",
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetSalesTaxRelevant" }
            }
        };
        var created = await _service.AddKnownBusinessAsync(dto);

        await _service.DeleteKnownBusinessAsync(created.Id);

        var deleted = await _service.GetKnownBusinessAsync(created.Id);
        Assert.That(deleted, Is.Null);
    }

    [Test]
    public async Task DeleteKnownBusinessAsync_NonExistingId_DoesNotThrow()
    {
        await Assert.DoesNotThrowAsync(async () => await _service.DeleteKnownBusinessAsync(999));
    }

    [Test]
    public async Task AddKnownBusinessAsync_WithMultipleOperations_PersistsAll()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Multi-Op Firma",
            Operations = new List<KnownBusinessOperationDto>
            {
                new() { Id = 0, OperationType = "SetSalesTaxRelevant" },
                new() { Id = 0, OperationType = "SetIncomeTaxRelevant" }
            }
        };

        var created = await _service.AddKnownBusinessAsync(dto);

        Assert.That(created.Operations, Has.Count.EqualTo(2));
        var types = created.Operations.Select(o => o.OperationType).ToHashSet();
        Assert.That(types, Does.Contain("SetSalesTaxRelevant"));
        Assert.That(types, Does.Contain("SetIncomeTaxRelevant"));
    }

    [Test]
    public async Task AddKnownBusinessAsync_WithNoFilters_PersistsNullFilters()
    {
        var dto = new KnownBusinessDto
        {
            Id = 0,
            Name = "Keine Filter Firma",
            TransactionSenderFilter = null,
            TransactionCommentFilter = null,
            DocumentNameFilter = null,
            Operations = new List<KnownBusinessOperationDto>()
        };

        var created = await _service.AddKnownBusinessAsync(dto);

        Assert.That(created.TransactionSenderFilter, Is.Null);
        Assert.That(created.TransactionCommentFilter, Is.Null);
        Assert.That(created.DocumentNameFilter, Is.Null);
    }
}
