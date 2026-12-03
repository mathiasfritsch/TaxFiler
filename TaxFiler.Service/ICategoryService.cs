using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public interface ICategoryService
{
    Task<IEnumerable<CategoryDto>> GetCategoriesAsync();
    Task<CategoryDto?> GetCategoryAsync(int id);
    Task<CategoryDto> AddCategoryAsync(CategoryDto dto);
    Task UpdateCategoryAsync(CategoryDto dto);
    Task DeleteCategoryAsync(int id);
}
