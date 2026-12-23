using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using System.Text;

namespace PersonalRatings;

public sealed class Policy : BasePluginConfiguration
{
    public bool EnableWeb { get; set; } = true;
    public bool AllowImport { get; set; } = true;
    public bool AllowExport { get; set; } = true;
}

public sealed class Extension : BasePlugin<Policy>, IHasWebPages
{
    public const string Prefix = "PersonalRatings.Web.";
    public static Extension? Current { get; private set; }
    public Extension(IApplicationPaths paths, IXmlSerializer serializer) : base(paths, serializer)
    {
        Current = this;
        SettingsFolder = Path.Combine(paths.DataPath, "BarracudaBits", "PersonalRatings");
    }
    public string SettingsFolder { get; }
    public override Guid Id => Guid.Parse("8f589e59-b89d-4fab-9b0b-3ee2dd4aa81f");
    public override string Name => "Personal Ratings";
    public override string Description => "Personal movie and series scores, poster badges, ranked lists, statistics and CSV tools for Jellyfin Web.";
    public IEnumerable<PluginPageInfo> GetPages()
    {
        yield return new PluginPageInfo { Name = "PersonalRatings", EmbeddedResourcePath = Prefix + "admin.html" };
    }
}

public sealed class Registration : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection services, IServerApplicationHost host)
    {
        services.AddSingleton<IStartupFilter, WebEntry>();
        services.AddSingleton<PreferencesStore>();
        services.Configure<Microsoft.AspNetCore.Mvc.MvcOptions>(options => options.Filters.Add(new MovieSort()));
    }
}

// Limit HTML transformation to the local Jellyfin Web shell. All other requests pass through.
internal sealed class WebEntry : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (HttpContext http, RequestDelegate downstream) =>
        {
            var req = http.Request;
            var res = http.Response;
            if (Extension.Current?.Configuration.EnableWeb != true || !HttpMethods.IsGet(req.Method)
                || !((req.Path.Value ?? "").EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase)
                || (req.Path.Value ?? "").EndsWith("/web/", StringComparison.OrdinalIgnoreCase)))
            {
                await downstream(http);
                return;
            }
            req.Headers.Remove("Accept-Encoding");
            req.Headers.Remove("If-None-Match");
            req.Headers.Remove("If-Modified-Since");
            req.Headers.Remove("Range");
            var output = res.Body;
            await using var capture = new MemoryStream();
            res.Body = capture;
            try { await downstream(http); }
            finally { res.Body = output; }

            if (res.StatusCode == 200 && res.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true
                && !res.Headers.ContainsKey("Content-Encoding") && !res.HasStarted)
            {
                var html = Encoding.UTF8.GetString(capture.GetBuffer(), 0, (int)capture.Length);
                var at = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
                if (at >= 0)
                {
                    var bytes = Encoding.UTF8.GetBytes(html.Insert(at,
                        "<script type=\"module\" src=\"../PersonalRatings/assets/app.js\"></script>"));
                    res.ContentLength = bytes.Length;
                    res.Headers.Remove("ETag");
                    res.Headers.CacheControl = "no-store";
                    await output.WriteAsync(bytes, http.RequestAborted);
                    return;
                }
            }
            capture.Position = 0;
            await capture.CopyToAsync(output, http.RequestAborted);
        });
        next(app);
    };
}
