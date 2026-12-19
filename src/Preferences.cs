using System.Text.Json;
using System.Text.RegularExpressions;

namespace PersonalRatings;

public sealed record Preferences(decimal Step = 0.1m, string Color = "#ffce61",
    string Badges = "hover", string Corner = "top-right", string Style = "star",
    string Order = "high", string Theme = "auto", string Language = "auto")
{
    public bool Valid() => Step is 0.1m or 0.5m or 1m
        && Color != null && Regex.IsMatch(Color, @"\A#[0-9a-fA-F]{6}\z")
        && Badges is "hover" or "always" or "off"
        && Corner is "top-left" or "bottom-left" or "top-right" or "bottom-right"
        && Style is "star" or "number" or "pill"
        && Order is "high" or "low" or "title"
        && Theme is "auto" or "light" or "dark"
        && Language is "auto" or "de" or "en";
}

public sealed class PreferencesStore
{
    private static string FileFor(Guid id) => Path.Combine(Extension.Current!.SettingsFolder, id.ToString("N") + ".json");
    private readonly object gate = new();

    public Preferences Load(Guid id)
    {
        lock (gate)
        {
            string path = FileFor(id);
            if (!File.Exists(path)) return new();
            try
            {
                var prefs = JsonSerializer.Deserialize<Preferences>(File.ReadAllText(path));
                if (prefs?.Valid() == true) return prefs;
            }
            catch (JsonException) { }
            return new();
        }
    }

    public void Save(Guid id, Preferences value)
    {
        lock (gate)
        {
            Directory.CreateDirectory(Extension.Current!.SettingsFolder);
            string path = FileFor(id);
            File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(value));
            File.Move(path + ".tmp", path, true);
        }
    }
}
