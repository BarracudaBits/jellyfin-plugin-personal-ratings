# Validation · Personal Ratings 1.0.0

Tested with the Windows x64 distribution of Jellyfin Server 12.4.0, its bundled web client and headless Chromium. The isolated server listened on loopback. Test data consisted of two generated video files and two local accounts. No production library was involved.

| Check | Result |
| --- | --- |
| Release build against Jellyfin.Controller 12.0.0 with .NET 10 | Passed, zero warnings |
| Stock and ElegantFin 26.09.05 CSS, German web UI | Passed with external font requests disabled |
| Enter 8,7 by keyboard, render 8.7, navigate to another title and back, remove | Passed in both styles |
| Open header panel, view rankings, save badge settings | Passed in both styles |
| Browser at 375 × 667, choose 1 and remove | Passed |
| Letterboxd CSV preview and import, native export, edit poster | Passed |
| Server restart, score and preferences retained | Passed |
| Stale and out-of-range updates | Rejected as expected |
| Disable import and export with server policy | Requests denied as expected |
| Restricted user, remove library access | No items in ranking, scoped ranking, import or poster results |
| Node CSV test suite | 4 passed |
| .NET logic checks including ranking 25,001 synthetic rows | 8 passed |

The large ranking check is an in-memory algorithm test. It is not a NAS load test. Series, episodes, alternate Jellyfin releases, third-party client shells, real touch hardware and a production upgrade were not verified end to end. Tests used sample CSV data, not live third-party accounts. The checks under tests/ are offline logic checks after dependency restore.

## 1.0.3.0 update

Jellyfin Server 12.4 returned HTTP 404 for versioned disable and uninstall calls when the installed package had three version components and the loaded assembly reported four. The package builder now checks exact equality before creating the archive.

With the original 1.0.3.0 ZIP installed locally, Jellyfin reported 1.0.3.0. The disable request succeeded and the disabled state persisted across restart. Re-enabling succeeded. Uninstall succeeded from both active and disabled states. After restart the plugin was absent from the plugin list and its installation directory was gone.

The header star and cast button had matching hover backgrounds in stock Jellyfin Web and ElegantFin. The Personal Ratings tooltip appeared below the star. The button opened the panel at 375 and 1280 pixels.

## 1.0.3.0 artwork revision

On Jellyfin 12.4 the installed plugin reported HasImage=true. Its image endpoint returned HTTP 200 and a byte-for-byte match to the bundled PNG. A profile without saved preferences returned top-left. All nine .NET checks passed.
