using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public interface IKnownBusinessService
{
    Task<IEnumerable<KnownBusinessDto>> GetKnownBusinessesAsync();
    Task<KnownBusinessDto?> GetKnownBusinessAsync(int id);
    Task<KnownBusinessDto> AddKnownBusinessAsync(KnownBusinessDto dto);
    Task UpdateKnownBusinessAsync(KnownBusinessDto dto);
    Task DeleteKnownBusinessAsync(int id);
}
