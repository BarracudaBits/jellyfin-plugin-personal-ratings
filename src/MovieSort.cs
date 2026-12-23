using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Model.Dto;
using MediaBrowser.Model.Querying;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace PersonalRatings;

// Jellyfin Web persists these valid native sort keys, so disabling the plugin
// also leaves the library usable. Only this exact combination opts in.
internal sealed class MovieSort : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var args = context.ActionArguments;
        if (Extension.Current?.Configuration.EnableWeb != true
            || context.RouteData.Values["controller"]?.ToString() != "Items"
            || context.RouteData.Values["action"]?.ToString() is not ("GetItems" or "GetItemsByUserIdLegacy")
            || !args.TryGetValue("sortBy", out var keys)
            || keys is not ItemSortBy[] order
            || order is not [ItemSortBy.CommunityRating, ItemSortBy.Name, ItemSortBy.SortName]
            || (args.TryGetValue("enableUserData", out var withUser) && withUser is false))
        {
            await next();
            return;
        }

        var start = args.TryGetValue("startIndex", out var offset) && offset is int index ? index : 0;
        var limit = args.TryGetValue("limit", out var count) && count is int size ? size : int.MaxValue;
        var descending = args.TryGetValue("sortOrder", out var direction)
            && direction is SortOrder[] { Length: > 0 } directions && directions[0] == SortOrder.Descending;
        args["startIndex"] = 0;
        args["limit"] = null;
        args["sortBy"] = new[] { ItemSortBy.SortName };
        args["sortOrder"] = new[] { SortOrder.Ascending };
        context.HttpContext.Response.Headers.CacheControl = "private, no-store";
        // Let Jellyfin apply its normal user permissions, parent, filters and grouping.
        var result = await next();
        if (result.Result is not ObjectResult { Value: QueryResult<BaseItemDto> page }) return;
        var ranked = page.Items.OrderBy(item => item.UserData?.Rating is null);
        ranked = descending ? ranked.ThenByDescending(item => item.UserData?.Rating)
                            : ranked.ThenBy(item => item.UserData?.Rating);
        page.TotalRecordCount = page.Items.Count;
        page.Items = ranked.ThenBy(item => item.SortName ?? item.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(item => item.Id).Skip(start).Take(limit).ToArray();
        page.StartIndex = start;
    }
}
