using Jellyfin.Database.Implementations.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PersonalRatings;

public sealed record Change(Guid Id, double? Score, double? Expected);
public sealed record Commit(Change[] Changes);

[ApiController, Authorize, Route("PersonalRatings"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class EndpointsController(IUserManager users, ILibraryManager manager,
    IUserDataManager ratings, PreferencesStore settings) : ControllerBase
{
    private static readonly object[] Locks = Enumerable.Range(0, 64).Select(_ => new object()).ToArray();
    private User? Member => Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var key)
        ? users.GetUserById(key) : null;

    [AllowAnonymous, HttpGet("assets/{file}")]
    public IActionResult Asset(string file)
    {
        if (file is not ("app.js" or "dictionary.js" or "transfer.js" or "ui.js" or "styles.css")) return NotFound();
        var stream = typeof(Extension).Assembly.GetManifestResourceStream(Extension.Prefix + file);
        if (stream == null) return NotFound();
        return File(stream, file.EndsWith(".js", StringComparison.Ordinal) ? "text/javascript" : "text/css");
    }

    [HttpGet("profile")]
    public IActionResult Profile()
    {
        if (Member is not { } member) return Unauthorized();
        var rules = Extension.Current!.Configuration;
        return Ok(new { Preferences = settings.Load(member.Id), rules.AllowExport, rules.AllowImport });
    }

    [HttpPut("profile")]
    public IActionResult Profile([FromBody] Preferences prefs)
    {
        if (Member is not { } member) return Unauthorized();
        if (!prefs.Valid()) return BadRequest();
        settings.Save(member.Id, prefs);
        return Ok(prefs);
    }

    [HttpPost("visible")]
    public IActionResult Visible([FromBody] Guid[] ids, CancellationToken token)
    {
        if (Member is not { } member) return Unauthorized();
        if (ids.Length > 120) return BadRequest();
        var lib = new Library(manager, ratings, member);
        return Ok(lib.Describe(ids.Distinct().Select(lib.Find).OfType<MediaBrowser.Controller.Entities.BaseItem>(), token).ToArray());
    }

    [HttpGet("ranking")]
    public IActionResult Ranking([FromQuery] Selection selection, [FromQuery] Guid? parent, CancellationToken token)
    {
        if (Member is not { } member) return Unauthorized();
        if (!selection.Valid || (!string.IsNullOrEmpty(selection.Kind) && !Library.Supported(selection.Kind))) return BadRequest();
        return Ok(selection.Page(new Library(manager, ratings, member).Scan(selection.Kind, parent, token)));
    }

    [HttpGet("transfer")]
    public IActionResult Transfer([FromQuery] bool importing, CancellationToken token)
    {
        if (Member is not { } member) return Unauthorized();
        var policy = Extension.Current!.Configuration;
        if (importing ? !policy.AllowImport : !policy.AllowExport) return Forbid();
        var entries = new Library(manager, ratings, member).Scan(null, null, token);
        return Ok(entries.Where(e => importing || e.Score.HasValue).ToArray());
    }

    [HttpPut("score")]
    public IActionResult SetScore([FromBody] Change change)
    {
        if (Member is not { } member) return Unauthorized();
        if (!ValidScore(change.Score)) return BadRequest();
        var state = Apply(member, change);
        return state == "saved" ? Ok(new { change.Id, change.Score }) : state == "conflict" ? Conflict() : NotFound();
    }

    [HttpPost("import")]
    public IActionResult Import([FromBody] Commit request, CancellationToken token)
    {
        if (Member is not { } member) return Unauthorized();
        if (!Extension.Current!.Configuration.AllowImport) return Forbid();
        if (request.Changes == null || request.Changes.Length is < 1 or > 100 ||
            request.Changes.Any(c => c == null || c.Score == null || !ValidScore(c.Score))) return BadRequest();
        return Ok(request.Changes.Select(c =>
        {
            token.ThrowIfCancellationRequested();
            return new { c.Id, State = Apply(member, c) };
        }).ToArray());
    }

    public static bool ValidScore(double? score) => score == null ||
        (score is >= 0 and <= 10 && Math.Round(score.Value, 1) == score.Value);

    private string Apply(User member, Change change)
    {
        var item = new Library(manager, ratings, member).Find(change.Id);
        if (item == null) return "missing";
        lock (Locks[(uint)HashCode.Combine(member.Id, change.Id) % Locks.Length])
        {
            var state = ratings.GetUserData(member, item);
            if (state == null) return "missing";
            if (state.Rating != change.Expected) return "conflict";
            var previous = state.Rating;
            state.Rating = change.Score;
            try { ratings.SaveUserData(member, item, state, UserDataSaveReason.UpdateUserRating, CancellationToken.None); }
            catch { state.Rating = previous; throw; }
        }
        return "saved";
    }
}
