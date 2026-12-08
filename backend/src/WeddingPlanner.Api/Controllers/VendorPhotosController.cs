using WeddingPlanner.Api.Auth;
using WeddingPlanner.Api.Dtos;
using WeddingPlanner.Api.Search;
using WeddingPlanner.Domain.Entities;
using WeddingPlanner.Infrastructure.Data;
using WeddingPlanner.Infrastructure.Storage;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace WeddingPlanner.Api.Controllers;

[ApiController]
[Route("api/vendor/me/photos")]
[Route("api/admin/vendors/{vendorId:int}/photos")]
[Authorize(Roles = Roles.Vendor + "," + Roles.Admin)]
public class VendorPhotosController : ControllerBase
{
    /// <summary>The dashboard shows this limit and a count (MAX_VENDOR_PHOTOS in pages/dashboard/dashboard.ts): change both together.</summary>
    private const int MaxPhotos = 20;
    private const long MaxBytes = 8 * 1024 * 1024; // 8 MB
    private static readonly string[] AllowedTypes = { "image/jpeg", "image/png", "image/webp" };

    private readonly AppDbContext _db;
    private readonly IPhotoStorage _storage;
    private readonly ILogger<VendorPhotosController> _logger;
    private readonly IndexNowQueue _indexNow;

    public VendorPhotosController(AppDbContext db, IPhotoStorage storage, ILogger<VendorPhotosController> logger,
        IndexNowQueue indexNow)
    {
        _db = db;
        _storage = storage;
        _logger = logger;
        _indexNow = indexNow;
    }

    /// <summary>
    /// The public profile looks different now: its sitemap date moves and the search engines hear
    /// of it (IndexNow drops the note unless the profile is public).
    /// </summary>
    private async Task TouchAsync(int vendorId)
    {
        await _db.Vendors.Where(v => v.Id == vendorId)
            .ExecuteUpdateAsync(s => s.SetProperty(v => v.UpdatedAt, DateTimeOffset.UtcNow));
        _indexNow.Vendor(vendorId);
    }

    /// <summary>The vendor's own photos, or any vendor's for an admin on the admin route.</summary>
    private int? VendorId => VendorScope.Resolve(User, RouteData);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<VendorPhotoAdminDto>>> List()
    {
        if (VendorId is not int vid) return Forbid();
        var photos = await _db.VendorPhotos
            .AsNoTracking()
            .Where(p => p.VendorId == vid)
            .OrderBy(p => p.SortOrder)
            .Select(p => new VendorPhotoAdminDto(p.Id, p.Url, p.AltText, p.IsRealWedding, p.SortOrder))
            .ToListAsync();
        return Ok(photos);
    }

    [HttpPost]
    [RequestSizeLimit(MaxBytes + 1024)]
    public async Task<ActionResult<VendorPhotoAdminDto>> Upload(IFormFile? file)
    {
        if (VendorId is not int vid) return Forbid();

        if (file is null || file.Length == 0)
            return BadRequest("No file provided.");
        if (file.Length > MaxBytes)
            return BadRequest("File too large (max 8 MB).");
        if (!AllowedTypes.Contains(file.ContentType))
            return BadRequest("Unsupported file type. Use JPG, PNG, or WebP.");

        // Content-Type and filename are client-controlled; only the magic bytes decide
        // whether this is stored (and which extension it's served with).
        string? ext;
        await using (var sniff = file.OpenReadStream())
        {
            ext = await ImageSniffer.DetectExtensionAsync(sniff);
        }
        if (ext is null)
            return BadRequest("Unsupported file type. Use JPG, PNG, or WebP.");

        var count = await _db.VendorPhotos.CountAsync(p => p.VendorId == vid);
        if (count >= MaxPhotos)
            return BadRequest($"Photo limit reached (max {MaxPhotos}).");

        StoredPhoto stored;
        await using (var stream = file.OpenReadStream())
        {
            stored = await _storage.UploadAsync(stream, $"photo{ext}");
        }

        var maxSort = await _db.VendorPhotos
            .Where(p => p.VendorId == vid)
            .Select(p => (int?)p.SortOrder)
            .MaxAsync() ?? -1;

        var photo = new VendorPhoto
        {
            VendorId = vid,
            Url = stored.Url,
            StorageId = stored.StorageId,
            SortOrder = maxSort + 1,
            IsRealWedding = false,
        };
        _db.VendorPhotos.Add(photo);
        await _db.SaveChangesAsync();
        await TouchAsync(vid);

        return Ok(new VendorPhotoAdminDto(photo.Id, photo.Url, photo.AltText, photo.IsRealWedding, photo.SortOrder));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] PhotoUpdateDto dto)
    {
        if (VendorId is not int vid) return Forbid();
        var photo = await _db.VendorPhotos.FirstOrDefaultAsync(p => p.Id == id && p.VendorId == vid);
        if (photo is null) return NotFound();

        photo.AltText = dto.Alt?.Trim();
        photo.IsRealWedding = dto.IsRealWedding;
        await _db.SaveChangesAsync();
        await TouchAsync(vid);
        return NoContent();
    }

    [HttpPut("order")]
    public async Task<IActionResult> Reorder([FromBody] PhotoReorderDto dto)
    {
        if (VendorId is not int vid) return Forbid();
        var photos = await _db.VendorPhotos.Where(p => p.VendorId == vid).ToListAsync();
        for (var i = 0; i < dto.Ids.Length; i++)
        {
            var photo = photos.FirstOrDefault(p => p.Id == dto.Ids[i]);
            if (photo is not null) photo.SortOrder = i;
        }
        await _db.SaveChangesAsync();
        await TouchAsync(vid);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (VendorId is not int vid) return Forbid();
        var photo = await _db.VendorPhotos.FirstOrDefaultAsync(p => p.Id == id && p.VendorId == vid);
        if (photo is null) return NotFound();

        _db.VendorPhotos.Remove(photo);
        await _db.SaveChangesAsync();
        await TouchAsync(vid);

        // Blob removal is best-effort AFTER the commit: an orphaned blob is
        // recoverable garbage; a failed save after deletion would leave the row
        // pointing at a blob that no longer exists.
        try
        {
            await _storage.DeleteAsync(photo.StorageId);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Orphaned photo blob {StorageId} could not be deleted.", photo.StorageId);
        }

        return NoContent();
    }
}
