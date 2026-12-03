using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;
using TaxFiler.DB.Model;
using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public class CategoryService(TaxFilerContext context) : ICategoryService
{
    public async Task<IEnumerable<CategoryDto>> GetCategoriesAsync()
    {
        var categories = await context.Categories
            .OrderBy(c => c.Name)
            .ToListAsync();

        return categories.Select(ToDto);
    }

    public async Task<CategoryDto?> GetCategoryAsync(int id)
    {
        var category = await context.Categories.FindAsync(id);
        return category == null ? null : ToDto(category);
    }

    public async Task<CategoryDto> AddCategoryAsync(CategoryDto dto)
    {
        var category = new Category
        {
            Name = dto.Name
        };

        context.Categories.Add(category);
        await context.SaveChangesAsync();

        return ToDto(category);
    }

    public async Task UpdateCategoryAsync(CategoryDto dto)
    {
        var category = await context.Categories.FindAsync(dto.Id);
        if (category == null)
        {
            return;
        }

        category.Name = dto.Name;
        await context.SaveChangesAsync();
    }

    public async Task DeleteCategoryAsync(int id)
    {
        var category = await context.Categories.FindAsync(id);
        if (category == null)
        {
            return;
        }

        context.Categories.Remove(category);
        await context.SaveChangesAsync();
    }

    private static CategoryDto ToDto(Category category) => new()
    {
        Id = category.Id,
        Name = category.Name
    };
}
