# Local developer build. Does not register, install, publish or replace a release.
param([switch]$Offline)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $version=(Get-Content 'automation/package.json' -Raw|ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+-snapshot\.\d+$') {throw 'Expected a snapshot version.'}
    $output=Join-Path $PWD "dist/AtlasWorkshop-v$version"
    if (!(Test-Path 'automation/node_modules/playwright-core/package.json')) {throw 'Run npm ci --prefix automation --ignore-scripts first.'}
    $cache=Join-Path $PWD '.packages'
    $restore=@("-p:RestorePackagesPath=$cache")
    if ($Offline) {$restore+=@("-p:RestoreSources=$cache",'-p:NuGetAudit=false')}
    dotnet publish desktop/AtlasWorkshop.csproj -c Release -r win-x64 --self-contained true -p:DebugType=None "-p:Version=$version" "-p:DefineConstants=ATLAS_AUTOMATION" @restore -o $output --nologo
    if ($LASTEXITCODE) {throw 'Snapshot build failed.'}
    $sdk=Join-Path $output automation
    $examples=Join-Path $output Collaboration
    New-Item -ItemType Directory $sdk,$examples -Force|Out-Null
    foreach($item in 'atlas.mjs','editor.mjs','live-ui.mjs','live.mjs','mcp.mjs','runtime.mjs','spec.mjs','store.mjs','package.json','package-lock.json','node_modules'){
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $item) -Destination $sdk -Force -Recurse
    }
    $map=Join-Path $examples '潮门列岛.atlas'
    if (!(Test-Path -LiteralPath $map)) {
        node "$sdk/atlas.mjs" create $map '{"example":"coast"}'
        if ($LASTEXITCODE) {throw 'Could not create the sample project.'}
    }
    Write-Output $output
} finally {Pop-Location}
