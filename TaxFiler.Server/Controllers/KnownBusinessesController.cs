using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TaxFiler.Model.Dto;
using TaxFiler.Service;

namespace TaxFiler.Server.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class KnownBusinessesController(IKnownBusinessService knownBusinessService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<KnownBusinessDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetKnownBusinesses()
    {
        var businesses = await knownBusinessService.GetKnownBusinessesAsync();
        return Ok(businesses);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(KnownBusinessDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetKnownBusiness(int id)
    {
        var business = await knownBusinessService.GetKnownBusinessAsync(id);
        if (business == null)
        {
            return NotFound();
        }
        return Ok(business);
    }

    [HttpPost]
    [ProducesResponseType(typeof(KnownBusinessDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> AddKnownBusiness([FromBody] KnownBusinessDto dto)
    {
        var created = await knownBusinessService.AddKnownBusinessAsync(dto);
        return CreatedAtAction(nameof(GetKnownBusiness), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateKnownBusiness(int id, [FromBody] KnownBusinessDto dto)
    {
        if (id != dto.Id)
        {
            return BadRequest("ID in URL does not match ID in body.");
        }
        await knownBusinessService.UpdateKnownBusinessAsync(dto);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteKnownBusiness(int id)
    {
        await knownBusinessService.DeleteKnownBusinessAsync(id);
        return NoContent();
    }
}
