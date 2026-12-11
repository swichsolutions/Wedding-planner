using Microsoft.EntityFrameworkCore;
using WeddingPlanner.Infrastructure.Data;

namespace WeddingPlanner.Api.Search;

/// <summary>
/// Which public pages have changed, and when: what the site asks before it serves a stored copy
/// of a page (GET /api/changes, <see cref="Controllers.ChangesController"/>; the site's side is
/// frontend/src/server.edge.ts). The site keeps a rendered page for a day; without this an edit
/// showed to the second visitor after it, and the first one got the page as it was before
/// (2026-12-11: a florist's city, corrected in the dashboard, still read "Tbilisi" on its page).
///
/// Every page has a mark, a number that grows whenever its data changes. The site writes the
/// mark it was told on the copy it stores, and renders the page again when the two differ. A
/// page nobody has touched since this process started has the process's own mark,
/// <see cref="Snapshot.Since"/>: the list lives in memory, so after a restart every stored copy
/// is rendered once more, which is the safe reading of "we no longer know what changed".
///
/// Fed by <see cref="IndexNowQueue"/>, which every write to a public page already calls: one
/// call there tells the search engines and this list.
/// </summary>
public class PageChanges
{
    /// <summary>More notes than this waiting to be read means nobody is asking: forget them and count every page as changed.</summary>
    private const int MaxWaiting = 2000;

    private readonly object _gate = new();
    private readonly SemaphoreSlim _reading = new(1, 1);
    private readonly Dictionary<string, long> _paths = new();
    private List<(IndexNowQueue.Note Note, long Mark)> _waiting = new();
    private long _last;
    private long _since;

    public PageChanges()
    {
        _since = NextMark();
    }

    public record Snapshot(long Since, IReadOnlyDictionary<string, long> Paths);

    /// <summary>
    /// A change, as the queue heard it. An address is marked at once; a vendor or an editorial
    /// page waits, with the mark of this moment, until the list is next asked for: finding its
    /// addresses takes the database, and the caller is in the middle of answering someone.
    /// </summary>
    public void Record(IndexNowQueue.Note note)
    {
        lock (_gate)
        {
            var mark = NextMark();
            if (note.Path is { } path) _paths[path] = mark;
            else if (_waiting.Count < MaxWaiting) _waiting.Add((note, mark));
            else
            {
                _waiting.Clear();
                _since = mark;
            }
        }
    }

    /// <summary>The marks as they are now, the waiting notes turned into addresses first.</summary>
    public async Task<Snapshot> CurrentAsync(AppDbContext db, CancellationToken ct)
    {
        await _reading.WaitAsync(ct);
        try
        {
            List<(IndexNowQueue.Note Note, long Mark)> waiting;
            lock (_gate)
            {
                waiting = _waiting;
                _waiting = new();
            }
            if (waiting.Count > 0)
            {
                Dictionary<string, long> found;
                try
                {
                    found = await AddressesAsync(db, waiting, ct);
                }
                catch
                {
                    // Not lost: they wait for the next question (the site serves by age meanwhile).
                    lock (_gate) _waiting.InsertRange(0, waiting);
                    throw;
                }
                lock (_gate)
                {
                    foreach (var (path, mark) in found)
                        if (!_paths.TryGetValue(path, out var known) || known < mark) _paths[path] = mark;
                }
            }
            lock (_gate) return new Snapshot(_since, new Dictionary<string, long>(_paths));
        }
        finally
        {
            _reading.Release();
        }
    }

    /// <summary>
    /// The addresses the notes stand for, each with the latest mark among its notes. A vendor
    /// that is not listed is included all the same (its addresses answer 404, so marking them
    /// costs nothing), and one that is gone by now is covered by the addresses its deletion noted.
    /// </summary>
    private static async Task<Dictionary<string, long>> AddressesAsync(
        AppDbContext db, List<(IndexNowQueue.Note Note, long Mark)> notes, CancellationToken ct)
    {
        var found = new Dictionary<string, long>();
        void Mark(IEnumerable<string> paths, long mark)
        {
            foreach (var p in paths)
                if (!found.TryGetValue(p, out var known) || known < mark) found[p] = mark;
        }

        var vendorMarks = notes.Where(n => n.Note.VendorId is not null)
            .GroupBy(n => n.Note.VendorId!.Value).ToDictionary(g => g.Key, g => g.Max(n => n.Mark));
        if (vendorMarks.Count > 0)
        {
            var ids = vendorMarks.Keys.ToList();
            var vendors = await db.Vendors.AsNoTracking()
                .Where(v => ids.Contains(v.Id) && v.City != "" && v.CitySlug != "")
                .Select(v => new { v.Id, Category = v.Category.Slug, v.Category.GroupKey, v.CitySlug, v.Slug, v.AlsoOffers })
                .ToListAsync(ct);
            foreach (var v in vendors)
            {
                Mark(IndexNowPaths.ForVendor(v.Category, v.GroupKey, v.CitySlug, v.Slug), vendorMarks[v.Id]);
                Mark(IndexNowPaths.ForAlsoOffered(v.AlsoOffers, v.CitySlug), vendorMarks[v.Id]);
            }
        }

        var contentMarks = notes.Where(n => n.Note.ContentId is not null)
            .GroupBy(n => n.Note.ContentId!.Value).ToDictionary(g => g.Key, g => g.Max(n => n.Mark));
        if (contentMarks.Count > 0)
        {
            var ids = contentMarks.Keys.ToList();
            var pages = await db.ContentPages.AsNoTracking()
                .Where(c => ids.Contains(c.Id))
                .Select(c => new { c.Id, c.Type, c.Slug })
                .ToListAsync(ct);
            foreach (var c in pages) Mark(IndexNowPaths.ForContent(c.Type, c.Slug), contentMarks[c.Id]);
        }

        return found;
    }

    /// <summary>
    /// The time in milliseconds, but never the same number twice: two changes in one millisecond
    /// must not look like one to a copy stored between them. Call under <see cref="_gate"/>
    /// (the constructor aside).
    /// </summary>
    private long NextMark()
    {
        _last = Math.Max(_last + 1, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        return _last;
    }
}
