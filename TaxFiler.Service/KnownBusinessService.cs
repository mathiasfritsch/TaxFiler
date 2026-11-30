using Microsoft.EntityFrameworkCore;
using TaxFiler.DB;
using TaxFiler.DB.Model;
using TaxFiler.Model.Dto;

namespace TaxFiler.Service;

public class KnownBusinessService(TaxFilerContext context) : IKnownBusinessService
{
    public async Task<IEnumerable<KnownBusinessDto>> GetKnownBusinessesAsync()
    {
        var businesses = await context.KnownBusinesses
            .Include(b => b.Operations)
            .ToListAsync();

        return businesses.Select(ToDto);
    }

    public async Task<KnownBusinessDto?> GetKnownBusinessAsync(int id)
    {
        var business = await context.KnownBusinesses
            .Include(b => b.Operations)
            .FirstOrDefaultAsync(b => b.Id == id);

        return business == null ? null : ToDto(business);
    }

    public async Task<KnownBusinessDto> AddKnownBusinessAsync(KnownBusinessDto dto)
    {
        var business = new KnownBusiness
        {
            Name = dto.Name,
            TransactionSenderFilter = dto.TransactionSenderFilter,
            TransactionCommentFilter = dto.TransactionCommentFilter,
            DocumentNameFilter = dto.DocumentNameFilter,
            Operations = dto.Operations
                .Select(o => new KnownBusinessOperation
                {
                    OperationType = Enum.Parse<KnownBusinessOperationType>(o.OperationType)
                })
                .ToList()
        };

        context.KnownBusinesses.Add(business);
        await context.SaveChangesAsync();

        return ToDto(business);
    }

    public async Task UpdateKnownBusinessAsync(KnownBusinessDto dto)
    {
        var business = await context.KnownBusinesses
            .Include(b => b.Operations)
            .FirstOrDefaultAsync(b => b.Id == dto.Id);

        if (business == null)
        {
            return;
        }

        business.Name = dto.Name;
        business.TransactionSenderFilter = dto.TransactionSenderFilter;
        business.TransactionCommentFilter = dto.TransactionCommentFilter;
        business.DocumentNameFilter = dto.DocumentNameFilter;

        // Replace operations: remove existing and add new ones
        context.KnownBusinessOperations.RemoveRange(business.Operations);
        business.Operations = dto.Operations
            .Select(o => new KnownBusinessOperation
            {
                KnownBusinessId = business.Id,
                OperationType = Enum.Parse<KnownBusinessOperationType>(o.OperationType)
            })
            .ToList();

        await context.SaveChangesAsync();
    }

    public async Task DeleteKnownBusinessAsync(int id)
    {
        var business = await context.KnownBusinesses.FindAsync(id);
        if (business != null)
        {
            context.KnownBusinesses.Remove(business);
            await context.SaveChangesAsync();
        }
    }

    private static KnownBusinessDto ToDto(KnownBusiness business) =>
        new()
        {
            Id = business.Id,
            Name = business.Name,
            TransactionSenderFilter = business.TransactionSenderFilter,
            TransactionCommentFilter = business.TransactionCommentFilter,
            DocumentNameFilter = business.DocumentNameFilter,
            Operations = business.Operations
                .Select(o => new KnownBusinessOperationDto
                {
                    Id = o.Id,
                    OperationType = o.OperationType.ToString()
                })
                .ToList()
        };
}
