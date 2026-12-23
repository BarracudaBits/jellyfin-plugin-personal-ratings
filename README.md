<h1 align="center">Personal Ratings for Jellyfin</h1>

<p align="center"><strong>Compare your score with the community rating and find the films you rated highest.</strong></p>

<p align="center">
  <a href="#installation"><img alt="Jellyfin catalog 1.0.4.0" src="https://img.shields.io/badge/catalog-1.0.4.0-77ded6?style=flat-square"></a>
  <img alt="Jellyfin Web 12" src="https://img.shields.io/badge/Jellyfin_Web-12-9484ed?style=flat-square">
  <img alt="English and German" src="https://img.shields.io/badge/languages-EN_%C2%B7_DE-ffce61?style=flat-square">
  <a href="LICENSE"><img alt="GPL version 3" src="https://img.shields.io/badge/license-GPLv3-6984aa?style=flat-square"></a>
</p>

![Four illustrated movie posters with personal scores from 9 to 7.2](docs/poster-badges.png)

<p align="center"><a href="#installation"><strong>Install in Jellyfin</strong></a> &nbsp; · &nbsp; <a href="#rate-a-title">Rate a title</a> &nbsp; · &nbsp; <a href="#explore-your-library">Explore your library</a> &nbsp; · &nbsp; <a href="#moving-ratings">Import and export</a></p>

Personal Ratings saves your scores for **movies, series and episodes** in your Jellyfin account. Everyone on the server can choose their own scoring steps, colors and poster badges. The plugin works with **standard Jellyfin Web** and **ElegantFin** without extra CSS.

**AI-assisted development** · I used OpenAI Codex to write plugin code, refine the rating controls and prepare this guide.

## Installation

**[Download Personal Ratings 1.0.4.0](https://github.com/BarracudaBits/jellyfin-plugin-personal-ratings/releases/tag/v1.0.4.0)** or install it directly from the Jellyfin catalog.

Copy the repository URL into Jellyfin. You only need to add it once.

```text
https://raw.githubusercontent.com/BarracudaBits/jellyfin-plugin-personal-ratings/main/manifest.json
```

1. In the server dashboard, open **Plugins → Manage Repositories**. Add **Personal Ratings** using the URL above and save.
2. Open the **Catalog**, select **Personal Ratings** and choose **Install**.
3. Restart Jellyfin, then reload the web client. Look for the **outline star** in the header.

> [!TIP]
> **Moving from another rating plugin?** Back up Jellyfin and disable the previous rating interface first. Personal Ratings has its own plugin ID. Scores already stored in Jellyfin’s personal rating field appear under the same account. Check a familiar title before importing anything.

<details>
<summary><strong>Manual installation and downloads</strong></summary>

Download the [plugin ZIP](https://raw.githubusercontent.com/BarracudaBits/jellyfin-plugin-personal-ratings/8fdfb244f8f91db273c7369a4db4cb2d98c59574/packages/Personal-Ratings-1.0.4.0.zip) and [SHA-256 checksum](https://raw.githubusercontent.com/BarracudaBits/jellyfin-plugin-personal-ratings/8fdfb244f8f91db273c7369a4db4cb2d98c59574/packages/Personal-Ratings-1.0.4.0.zip.sha256). Stop Jellyfin. Create `Personal Ratings_1.0.4.0` inside the server’s plugins directory and extract the ZIP directly into it. The DLL, personal-ratings.png, LICENSE and meta.json should sit together. Restart Jellyfin and refresh the browser.

</details>

## Rate a title

The **gold star** on the title page shows your score. In ElegantFin, the community star has a blue-green gradient.

In this example, the community gave *Northlight* **7.3**. Your gold star shows **9**. Enter **8.5** and choose **Save** to change your score. The community rating stays the same.

![Northlight at dusk with the Personal Ratings menu open and 8.5 ready to save](docs/northlight-ratings.png)

| Action | How it works |
| --- | --- |
| **Quick score** | Choose any whole number from 1 to 10 to save immediately. |
| **Fine adjustment** | Use − and +, or press the arrow keys in the score field. Choose increments of 0.1, 0.5 or 1. |
| **Keyboard entry** | Type `8.5` or `8,5` and press Enter. Scores display with a decimal point. |
| **Clear a score** | Choose **Remove rating**. The title returns to your unrated list. |

## Explore your library

### Sort movies by your personal rating

In Jellyfin Web, open the **Movies** tab of your movie library and choose **Sort → Personal rating**. The first click puts your highest scores first. Choose **Personal rating** again to reverse the order. In **folder view**, choose **Personal rating** from the **Sort by** dropdown and set the direction with **Sort order**.

Jellyfin uses the scores saved under your account. The order applies across all pages of the filtered results. Tied scores are ordered by title, and unrated movies appear last in either direction.

### Filter your scores and see your Top 10

![The outline star in the Jellyfin header opens Personal Ratings](docs/toolbar.png)

Open the **outline star** in the header and choose **Library**. Looking for a film you loved? Set the minimum to **8**, sort by **Highest first** and choose **Apply**. For a shorter list, choose **Top 10**. Expand the distribution to see how often you use each score.

![The Library panel ranks four sample films and shows their rating distribution](docs/library-panel.png)

The panel has its own filters and sort order. You can explore your Top 10 here and return to the same view in your movie library.

<details>
<summary><strong>Customize your stars and poster badges</strong></summary>

New accounts start with badges in the **top-left corner**. Existing preferences are preserved. Open **Settings** to choose a corner, change the star color or show only the number. Keep badges visible, reveal them on hover or keyboard focus, or switch them off. Touch-only screens show hover badges continuously. The interface follows the web client language with English and German overrides.

![Settings for scoring steps, badge placement, display style, theme and language](docs/settings-panel.png)

</details>

*The examples use the plugin’s web controls with fictional titles and original poster artwork in a demo layout.*

Server administrators can toggle the web integration, CSV import and CSV export independently in the plugin configuration. Reload Jellyfin Web after a policy change.


## Moving ratings

Scores are stored in Jellyfin user data. Existing scores in that field appear without importing. Preferences are stored in the server data directory under `BarracudaBits/PersonalRatings`, one JSON file per account. Removing this plugin does not erase scores. Shared or linked Jellyfin items may share user data. A backup is recommended before any bulk edit.

CSV files use UTF-8, comma or semicolon delimiters and a header. Import files up to 20 MB. Supported layouts include this plugin's export, IMDb (Const, Your Rating), Letterboxd (Name, Year, Letterboxd URI, Rating) and flat Trakt-style CSV (type, imdb_id or tmdb_id, rating). There is no third-party login or live synchronization. Letterboxd ratings are doubled. Native CSV uses a 0–10 scale with at most one decimal. Zero is distinct from an absent rating.

Review the preview before importing. Exact item IDs, provider IDs or a unique title and year without identifiers are used. Missing, inconsistent, repeated and ambiguous matches are skipped. Existing scores stay intact unless you select overwrite. Each batch checks expected scores on the server. Imports are not one atomic transaction. If interrupted, review the file again before continuing.

## Architecture and limits

See the [test report](TESTING.md) for verified scenarios and limitations.

A dedicated controller scopes requests to the authenticated user. Score changes use Jellyfin's user data manager. The library scan reads server pages of 500 and batches user data. Ranking currently materializes matching rows per query. Transfer reads a full authorized snapshot. Large libraries can therefore take longer and use more memory.

The server injects one module into the bundled web HTML response. It does not patch files on disk or replace global fetch functions. The module uses the active web client, DOM elements and same-origin endpoints. External web hosting, native TV apps, mobile native interfaces and casting screens are outside the tested scope. Web client markup changes or other custom CSS may require adjustments.

## Build and verify

Use .NET 10 SDK, Node.js 22+ for tests and PowerShell 7 for packaging.

```powershell
dotnet build src -c Release
dotnet run --project tests/Checks.csproj -c Release
node --test tests/transfer.test.js
./package.ps1
```

To build a Jellyfin catalog, supply the permanent HTTP(S) directory URL as `-BaseUrl`. Serve the generated ZIP, PNG and manifest together at that location. Avoid temporary package sources on another PC. The catalog checksum uses Jellyfin's MD5 field. A separate SHA-256 file is included for download verification.

Plugin ID · `8f589e59-b89d-4fab-9b0b-3ee2dd4aa81f`

Copyright 2026 BarracudaBits. Distributed under GNU GPL version 3 only. See LICENSE.
