param([string]$BaseUrl,[string]$OutDir='dist')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$meta=Get-Content meta.json -Raw|ConvertFrom-Json
$null=New-Item -ItemType Directory -Force -Path $OutDir
# Jellyfin looks up disable and uninstall requests by the exact assembly version.
$dll='src/bin/Release/net10.0/BarracudaBits.PersonalRatings.dll'
$assemblyVersion=[Reflection.AssemblyName]::GetAssemblyName((Resolve-Path $dll).Path).Version
if ($meta.version -ne $assemblyVersion.ToString()) {
    throw "Jellyfin metadata version $($meta.version) must match assembly version $assemblyVersion"
}
$displayVersion=if ($assemblyVersion.Revision -eq 0) { $assemblyVersion.ToString(3) } else { $assemblyVersion.ToString() }
$archive="Personal-Ratings-$displayVersion.zip"
$zip=Join-Path $OutDir $archive
Compress-Archive -LiteralPath 'src/bin/Release/net10.0/BarracudaBits.PersonalRatings.dll','LICENSE','meta.json' -DestinationPath $zip -Force
$hash=(Get-FileHash $zip -Algorithm SHA256).Hash
"$hash  $archive" | Set-Content "$zip.sha256" -Encoding ascii
if($BaseUrl){
    if($BaseUrl -notmatch '^https?://[^/]+') {throw 'Expected HTTP or HTTPS base URL'}
    $version=[ordered]@{
        version=$meta.version
        targetAbi=$meta.targetAbi
        changelog=$meta.changelog
        timestamp=$meta.timestamp
        sourceUrl=$BaseUrl.TrimEnd('/')+'/'+$archive
        checksum=(Get-FileHash $zip -Algorithm MD5).Hash.ToLowerInvariant()
    }
    $entry=[ordered]@{
        guid=$meta.guid
        name=$meta.name
        owner=$meta.owner
        category=$meta.category
        overview=$meta.overview
        description=$meta.description
        versions=@($version)
    }
    ConvertTo-Json -InputObject @($entry) -Depth 6 | Set-Content (Join-Path $OutDir 'manifest.json') -Encoding utf8
}
Write-Output $hash
