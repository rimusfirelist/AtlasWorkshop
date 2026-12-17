# PowerShell 7 on Windows. Run against a built package and its published DLL.
# All files and shortcut targets are inside a new fixture directory. No installation.
param([Parameter(Mandatory)][string]$Msi,[Parameter(Mandatory)][string]$AssemblyPath)
$ErrorActionPreference='Stop'
$testDir=Join-Path $PSScriptRoot ('output/desktop-'+[guid]::NewGuid().ToString('N'))
$old=Join-Path $testDir '旧路径\'
$new=Join-Path $testDir 'New Folder\'
$desktop=Join-Path $testDir 'Desktop'
foreach($dir in $old,$new,$desktop){[void](New-Item -Path $dir -ItemType Directory)}
function Confirm-AtlasTest($pass,[string]$reason){if(!$pass){throw $reason}}

$assembly=[Reflection.Assembly]::LoadFrom((Resolve-Path -LiteralPath $AssemblyPath).Path)
$type=$assembly.GetType('AtlasWorkshop.RecentFiles',$true)
function New-AtlasHistory{$type.GetConstructors([Reflection.BindingFlags]'Public,NonPublic,Instance')[0].Invoke(@([string]$testDir))}
$history=New-AtlasHistory
function Invoke-AtlasHistory([string]$name,[object[]]$values=@()){
    $type.GetMethod($name,[Reflection.BindingFlags]'Instance,NonPublic').Invoke($history,[string[]]$values)
}
$first=Join-Path $old 'map.atlas'
$second=Join-Path $new 'map.atlas'
[IO.File]::WriteAllText($first,'content')
Invoke-AtlasHistory Remember $first
Invoke-AtlasHistory Remember $second
$history=New-AtlasHistory
$items=@(Invoke-AtlasHistory Read)
Confirm-AtlasTest ($items.Count -eq 2 -and $items[0].Path -eq $second) 'Same-name files or reload failed'
Invoke-AtlasHistory Remember ($first.ToUpperInvariant())
Confirm-AtlasTest ((@(Invoke-AtlasHistory Read))[0].Id -eq $items[1].Id) 'Case insensitive deduplication failed'
Confirm-AtlasTest ((Invoke-AtlasHistory Resolve $items[0].Id) -eq $second) 'Wrong path'
$rejected=$false
try{Invoke-AtlasHistory Resolve $first}catch{$rejected=$true}
Confirm-AtlasTest $rejected 'Accepted an arbitrary path instead of an ID'
Invoke-AtlasHistory Remove $items[1].Id
Confirm-AtlasTest (@(Invoke-AtlasHistory Read).Count -eq 1) 'Remove failed'
foreach($n in 1..14){Invoke-AtlasHistory Remember (Join-Path $new "$n.atlas")}
Invoke-AtlasHistory Remember (Join-Path $new 'not-a-map.txt')
$items=@(Invoke-AtlasHistory Read)
Confirm-AtlasTest ($items.Count -eq 10 -and $items[-1].Path.EndsWith('5.atlas')) 'Limit failed'
Invoke-AtlasHistory Clear
Confirm-AtlasTest (@(Invoke-AtlasHistory Read).Count -eq 0 -and [IO.File]::ReadAllText($first) -eq 'content') 'Clear damaged project'
Write-Output 'PASS recent files, reload, same names, IDs, deduplication, pruning and clear'

# Exercise the embedded Windows Installer script with the real Session object.
# Substitute only the desktop lookup in an isolated copy, then read back the
# stream before invoking either action. No action ever runs on the original MSI.
$wi=New-Object -ComObject WindowsInstaller.Installer
$wi.UILevel=2
$fixture=Join-Path $testDir 'test.msi'
Copy-Item -LiteralPath $Msi -Destination $fixture
$db=$wi.OpenDatabase($fixture,1)
function Get-AtlasScript {
    $view=$db.OpenView("SELECT Data FROM Binary WHERE Name='DesktopLink'")
    [void]$view.Execute()
    $record=$view.Fetch()
    $source=$record.ReadStream(1,$record.DataSize(1),2)
    [void]$view.Close()
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($record)
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($view)
    $source
}
$script=Get-AtlasScript
$lookup='shell.SpecialFolders("Desktop")'
Confirm-AtlasTest ($script.Contains($lookup) -and $script -ceq [IO.File]::ReadAllText((Join-Path $PSScriptRoot '../installer/DesktopLink.js'))) 'Unexpected embedded script'
$redirected=$script.Replace($lookup,($desktop | ConvertTo-Json -Compress -EscapeHandling EscapeNonAscii))
$testFile=Join-Path $testDir 'redirect.js'
[IO.File]::WriteAllText($testFile,$redirected,[Text.Encoding]::ASCII)
$record=$wi.CreateRecord(1)
$record.SetStream(1,$testFile)
$view=$db.OpenView("UPDATE Binary SET Data=? WHERE Name='DesktopLink'")
[void]$view.Execute($record)
[void]$view.Close()
$db.Commit()
Confirm-AtlasTest ((Get-AtlasScript) -ceq $redirected -and !$redirected.Contains('SpecialFolders')) 'Test desktop substitution failed'
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($view)
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($record)
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($db)
foreach($dir in $old,$new){[IO.File]::WriteAllBytes((Join-Path $dir 'AtlasWorkshop.exe'),[byte[]]@())}
# Open the copy in a normal session. The read-only validation engine cannot run
# either of the embedded script actions. Never run the INSTALL or ExecuteAction sequences.
$session=$wi.OpenPackage($fixture,0)
foreach($action in 'FindRelatedProducts','AppSearch'){
    Confirm-AtlasTest ($session.DoAction($action) -eq 1) "Failed $action"
}
if($session.Property('WIX_UPGRADE_DETECTED')){
    $exe=$wi.ComponentPath($session.Property('WIX_UPGRADE_DETECTED').Split(';')[0],'{7047E498-ABE2-5A0F-BBC8-0DC96A14AF7A}')
    if($exe -and (Test-Path -LiteralPath $exe -PathType Leaf)){
        Confirm-AtlasTest ($session.Property('COMPONENTDIR') -eq [IO.Path]::GetDirectoryName($exe)+'\') 'MSI component locator did not resolve the existing editor directory'
        Write-Output 'PASS discovered installed editor by component key path'
    }
}
$session.Property('INSTALLFOLDER')=$old
foreach($action in 'CostInitialize','FileCost','CostFinalize'){
    Confirm-AtlasTest ($session.DoAction($action) -eq 1) "Failed $action"
}
Confirm-AtlasTest ($session.TargetPath('INSTALLFOLDER') -eq $old) 'Wrong test destination'
$session.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')=''
[void]$session.DoAction('AddDesktopLink')
Confirm-AtlasTest (!(Get-ChildItem -LiteralPath $desktop)) 'Unchecked created shortcut'
$shell=New-Object -ComObject WScript.Shell
$other=Join-Path $desktop 'Atlas Workshop.lnk'
$unrelated=$shell.CreateShortcut($other)
$unrelated.TargetPath=$first
$unrelated.Save()
$session.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')='1'
[void]$session.DoAction('AddDesktopLink')
[void]$session.DoAction('AddDesktopLink')
$ours=Join-Path $desktop 'Atlas Workshop (2).lnk'
Confirm-AtlasTest ((Test-Path -LiteralPath $ours) -and $shell.CreateShortcut($ours).TargetPath -eq (Join-Path $old 'AtlasWorkshop.exe')) 'Missing or wrong shortcut'
Confirm-AtlasTest (@(Get-ChildItem -LiteralPath $desktop).Count -eq 2) 'Unexpected duplicate shortcut'
$session.TargetPath('INSTALLFOLDER')=$new
$session.Property('PREVIOUSDIR')=$old
$session.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')=''
[void]$session.DoAction('AddDesktopLink')
Confirm-AtlasTest ($shell.CreateShortcut($ours).TargetPath -eq (Join-Path $new 'AtlasWorkshop.exe')) 'Moved installation left a stale shortcut'
[void]$session.DoAction('RemoveDesktopLink')
Confirm-AtlasTest (!(Test-Path -LiteralPath $ours) -and $shell.CreateShortcut($other).TargetPath -eq $first) 'Incorrect uninstall cleanup'
Write-Output 'PASS real MSI shortcut actions, opt-in, collision, duplicate prevention, relocation and uninstall cleanup on a test desktop'
