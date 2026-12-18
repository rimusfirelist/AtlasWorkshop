# PowerShell 7, .NET 8 SDK, Windows x64. All generated files stay out of source control.
param([switch]$Offline)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $version = ([xml](Get-Content desktop/AtlasWorkshop.csproj -Raw)).Project.PropertyGroup.Version
    $wix = Join-Path $PWD 'dist/wix5/wix.exe'
    $ui = Join-Path $PWD '.wix/extensions/WixToolset.UI.wixext/5.0.2/wixext5/WixToolset.UI.wixext.dll'
    if (!(Test-Path -LiteralPath $wix)) {
        if ($Offline) {throw 'Run once with Internet access to restore WiX.'}
        dotnet tool install wix --version 5.0.2 --tool-path dist/wix5
        if ($LASTEXITCODE) {throw 'WiX install failed'}
    }
    if (!(Test-Path -LiteralPath $ui)) {
        if ($Offline) {throw 'Missing WiX UI extension'}
        & $wix extension add WixToolset.UI.wixext/5.0.2
        if ($LASTEXITCODE) {throw 'WiX UI restore failed'}
    }
    # A fresh staging directory excludes previous runs, profile data and test output.
    $work = Join-Path $PWD ('dist/msi-' + [guid]::NewGuid().ToString('N'))
    $app = Join-Path $work app
    $cache = Join-Path $PWD .packages
    $restore = @("-p:RestorePackagesPath=$cache")
    if ($Offline) {$restore += @("-p:RestoreSources=$cache",'-p:NuGetAudit=false')}
    dotnet publish desktop/AtlasWorkshop.csproj -c Release -r win-x64 --self-contained true -p:DebugType=None -p:DefineConstants=ATLAS_AUTOMATION @restore -o $app --nologo
    if ($LASTEXITCODE) {throw 'Publish failed'}
    $mode = if ($Offline) {'--offline'} else {'--online'}
    node automation/stage.mjs $app $version $mode
    if ($LASTEXITCODE) {throw 'Collaboration payload failed'}
    New-Item (Join-Path $app 'installed.flag') -ItemType File -Value 'Use per-user storage' | Out-Null
    Copy-Item -LiteralPath notices -Destination $app -Recurse
    Copy-Item -LiteralPath THIRD_PARTY.md -Destination $app
    $assets = Get-Content desktop/obj/project.assets.json -Raw | ConvertFrom-Json -AsHashtable
    $packs = @($assets.libraries.Keys | Where-Object {$_ -match '^Microsoft\.Web\.WebView2/'})
    foreach ($item in $assets.project.frameworks.Values.downloadDependencies) {
        if ($item.name -match '^Microsoft\.(NETCore|WindowsDesktop)\.App\.Runtime\.win-x64$') {
            $packs += $item.name + '/' + $item.version.Split(',')[0].TrimStart('[')
        }
    }
    foreach ($dep in $packs) {
        $root = Join-Path $cache $dep
        foreach ($file in (Get-ChildItem $root -File | Where-Object Name -Match 'license|notice')) {
            Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $app ('notices/' + $dep.Split('/')[0] + '-' + $file.Name))
        }
    }
    foreach ($name in 'AtlasWorkshop.exe','web/guide/index.html','web/practice.js','web/lessons.js','web/cursors.js') {
        if (!(Test-Path -LiteralPath (Join-Path $app $name))) {throw "Missing $name"}
    }
    $xml = [System.Text.StringBuilder]::new()
    function Write-AtlasDirectory([string]$Path) {
        foreach ($item in (Get-ChildItem -LiteralPath $Path | Sort-Object Name)) {
            $rel = [IO.Path]::GetRelativePath($app, $item.FullName)
            if ($rel -notmatch '^[a-zA-Z0-9_.@+\\-]+$' -or $rel -match '\.atlas($|-)|recent-files\.json|startup\.txt|\.log$|\.pdb$') {throw "Unexpected input $rel"}
            $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($rel))).Substring(0,24)
            if ($item.PSIsContainer) {
                [void]$xml.AppendLine(('<Directory Id="d{0}" Name="{1}">' -f $hash,$item.Name))
                Write-AtlasDirectory $item.FullName
                [void]$xml.AppendLine('</Directory>')
            } else {
                [void]$xml.AppendLine(('<Component Id="c{0}" Guid="*"><File Id="f{0}" Source="$(var.App)\{1}" KeyPath="yes" /></Component>' -f $hash,$rel))
            }
        }
    }
    [void]$xml.AppendLine('<Wix xmlns="http://wixtoolset.org/schemas/v4/wxs"><Fragment><DirectoryRef Id="INSTALLFOLDER">')
    Write-AtlasDirectory $app
    $refs = [regex]::Matches($xml.ToString(),'<Component Id="([^"]+)"') | ForEach-Object { '<ComponentRef Id="' + $_.Groups[1].Value + '" />' }
    [void]$xml.AppendLine('</DirectoryRef><ComponentGroup Id="Payload">' + ($refs -join "`n") + '</ComponentGroup></Fragment></Wix>')
    $payload = Join-Path $work Payload.wxs
    Set-Content -LiteralPath $payload -Value $xml.ToString() -Encoding utf8
    $out = Join-Path $PWD "dist/AtlasWorkshop-v$version-x64.msi"
    & $wix build -arch x64 -culture zh-CN -ext $ui -d "App=$app" -d "Version=$version" -pdbtype none -intermediatefolder (Join-Path $work wix) -o $out installer/Atlas.wxs $payload
    if ($LASTEXITCODE) {throw 'MSI build failed'}
    & (Join-Path $PSScriptRoot verify.ps1) -Msi $out
    $html = Get-Content -LiteralPath web/guide/index.html -Raw -Encoding utf8
    $portable = [regex]::Replace($html, 'src="([a-z-]+\.webp)"', {
        param($m)
        $image = Join-Path $PWD ('web/guide/' + $m.Groups[1].Value)
        'src="data:image/webp;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($image)) + '"'
    })
    Set-Content -LiteralPath "dist/AtlasWorkshop-v$version-Guide.html" -Value $portable -Encoding utf8
    Write-Output $app
    Get-FileHash -LiteralPath $out -Algorithm SHA256 | Format-List
} finally { Pop-Location }
