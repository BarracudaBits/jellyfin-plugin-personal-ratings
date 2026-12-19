using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Entities;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.Querying;

namespace PersonalRatings;

public sealed record Entry(string Id, string Title, int? Year, string Kind, double? Score,
    string? Imdb, string? Tmdb, string? Tvdb);

public sealed record Selection(string? Search = null, string? Kind = null, string? Status = null,
    double? Min = null, double? Max = null, string? Order = null, int Offset = 0, int Limit = 60)
{
    public bool Valid => Offset >= 0 && Limit is >= 1 and <= 500
        && (Min is null or >= 0 and <= 10) && (Max is null or >= 0 and <= 10)
        && !(Min > Max) && Order is null or "high" or "low" or "title"
        && Status is null or "all" or "rated" or "unrated";

    public object Page(IEnumerable<Entry> input)
    {
        var filtered = input.Where(e =>
            (string.IsNullOrWhiteSpace(Search) || e.Title.Contains(Search.Trim(), StringComparison.OrdinalIgnoreCase))
            && (string.IsNullOrEmpty(Kind) || Kind == e.Kind)
            && (Status != "rated" || e.Score.HasValue)
            && (Status != "unrated" || !e.Score.HasValue)
            && (!Min.HasValue || e.Score >= Min) && (!Max.HasValue || e.Score <= Max)).ToList();
        var ordered = Order switch
        {
            "title" => filtered.OrderBy(e => e.Title, StringComparer.OrdinalIgnoreCase),
            "low" => filtered.OrderBy(e => e.Score ?? double.PositiveInfinity),
            _ => filtered.OrderByDescending(e => e.Score)
        };
        var histogram = new int[11];
        var rated = 0;
        double sum = 0;
        foreach (var e in filtered)
        {
            if (e.Score is not (>= 0 and <= 10)) continue;
            histogram[(int)e.Score.Value]++;
            sum += e.Score.Value;
            rated++;
        }
        return new
        {
            Total = filtered.Count, Rated = rated,
            Average = rated == 0 ? (double?)null : Math.Round(sum / rated, 2),
            Histogram = histogram,
            Rows = ordered.ThenBy(e => e.Title, StringComparer.OrdinalIgnoreCase).ThenBy(e => e.Id, StringComparer.Ordinal)
                .Skip(Offset).Take(Limit).ToArray()
        };
    }
}

internal sealed class Library(ILibraryManager manager, IUserDataManager ratings, User member)
{
    public static bool Supported(string kind) => kind is "Movie" or "Series" or "Episode";
    public BaseItem? Find(Guid id)
    {
        var item = manager.GetItemById<BaseItem>(id, member);
        return item != null && Supported(item.GetBaseItemKind().ToString()) && item.IsVisible(member) ? item : null;
    }

    public IEnumerable<Entry> Describe(IEnumerable<BaseItem> source, CancellationToken token)
    {
        foreach (var block in source.Chunk(400))
        {
            token.ThrowIfCancellationRequested();
            var data = ratings.GetUserDataBatch(block, member);
            foreach (var item in block)
            {
                string? External(string name) => item.ProviderIds.TryGetValue(name, out string? id) ? id : null;
                yield return new Entry(item.Id.ToString("N"), item is MediaBrowser.Controller.Entities.TV.Episode ep
                    ? $"{ep.SeriesName} · S{ep.ParentIndexNumber:00}E{ep.IndexNumber:00} · {ep.Name}" : item.Name, item.ProductionYear, item.GetBaseItemKind().ToString(),
                    data.GetValueOrDefault(item.Id)?.Rating, External("Imdb"), External("Tmdb"), External("Tvdb"));
            }
        }
    }

    public IEnumerable<Entry> Scan(string? kind, Guid? parent, CancellationToken token)
    {
        Folder? folder = parent.HasValue ? manager.GetItemById<BaseItem>(parent.Value, member) as Folder : manager.GetUserRootFolder();
        if (folder == null || (parent.HasValue && !folder.IsVisible(member))) yield break;
        var query = new InternalItemsQuery(member)
        {
            Recursive = true, CollapseBoxSetItems = false, IsVirtualItem = false,
            IncludeItemTypes = kind switch
            {
                "Movie" => [BaseItemKind.Movie],
                "Series" => [BaseItemKind.Series],
                "Episode" => [BaseItemKind.Episode],
                _ => [BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Episode]
            },
            EnableTotalRecordCount = false,
            Limit = 500,
            OrderBy = [(ItemSortBy.SortName, Jellyfin.Database.Implementations.Enums.SortOrder.Ascending)]
        };
        var seen = new HashSet<Guid>();
        for (int offset = 0; ; )
        {
            token.ThrowIfCancellationRequested();
            query.StartIndex = offset;
            var items = folder.GetItems(query).Items;
            var batch = items.Where(i => seen.Add(i.Id)).ToList();
            if (batch.Count == 0) yield break;
            foreach (var row in Describe(batch, token)) yield return row;
            offset += items.Count;
            if (items.Count < query.Limit) yield break;
        }
    }
}

