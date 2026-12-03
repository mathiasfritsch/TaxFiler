using TaxFiler.Model.Dto;

namespace TaxFiler.Service.Test;

[TestFixture]
public class CategoryServiceTests
{
    private TestTaxFilerContext _context;
    private CategoryService _service;

    [SetUp]
    public void SetUp()
    {
        _context = new TestTaxFilerContext();
        _service = new CategoryService(_context);
    }

    [TearDown]
    public void TearDown()
    {
        _context.Dispose();
    }

    [Test]
    public async Task AddCategoryAsync_ValidDto_PersistsAndReturnsWithId()
    {
        var created = await _service.AddCategoryAsync(new CategoryDto
        {
            Id = 0,
            Name = "Steuerberaterin"
        });

        Assert.That(created.Id, Is.GreaterThan(0));
        Assert.That(created.Name, Is.EqualTo("Steuerberaterin"));
    }

    [Test]
    public async Task UpdateCategoryAsync_ExistingCategory_UpdatesName()
    {
        var created = await _service.AddCategoryAsync(new CategoryDto { Id = 0, Name = "Hotel" });

        await _service.UpdateCategoryAsync(new CategoryDto { Id = created.Id, Name = "Bahn" });

        var updated = await _service.GetCategoryAsync(created.Id);
        Assert.That(updated, Is.Not.Null);
        Assert.That(updated!.Name, Is.EqualTo("Bahn"));
    }

    [Test]
    public async Task DeleteCategoryAsync_ExistingCategory_RemovesIt()
    {
        var created = await _service.AddCategoryAsync(new CategoryDto { Id = 0, Name = "Privatentnahme" });

        await _service.DeleteCategoryAsync(created.Id);

        var deleted = await _service.GetCategoryAsync(created.Id);
        Assert.That(deleted, Is.Null);
    }
}
