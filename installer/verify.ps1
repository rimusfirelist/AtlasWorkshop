# Validate the MSI offline, without installing or executing any packaged binaries.
param([Parameter(Mandatory)][string]$Msi)
$ErrorActionPreference = 'Stop'
$path = (Resolve-Path -LiteralPath $Msi).Path
$installer = New-Object -ComObject WindowsInstaller.Installer
$installer.UILevel = 2
$db = $installer.OpenDatabase($path,0)
function Confirm-AtlasRow([string]$Query) {
    $view = $db.OpenView($Query)
    $view.Execute()
    if (!$view.Fetch()) {throw "Missing MSI row: $Query"}
    $view.Close()
}
function Get-AtlasValue([string]$Query) {
    $view=$db.OpenView($Query)
    [void]$view.Execute()
    $row=$view.Fetch()
    if (!$row) {throw "Missing MSI value: $Query"}
    $result=$row.StringData(1)
    [void]$view.Close()
    return $result
}
$upgradeCode='{5D6583B7-FD7E-4D85-9E33-1A68FD0B961C}'
$version=Get-AtlasValue "SELECT Value FROM Property WHERE Property='ProductVersion'"
Confirm-AtlasRow "SELECT * FROM Upgrade WHERE UpgradeCode='$upgradeCode' AND VersionMax='$version' AND ActionProperty='WIX_UPGRADE_DETECTED'"
Confirm-AtlasRow "SELECT * FROM Upgrade WHERE UpgradeCode='$upgradeCode' AND VersionMin='$version' AND ActionProperty='WIX_DOWNGRADE_DETECTED'"
Confirm-AtlasRow "SELECT * FROM CompLocator WHERE ComponentId='{7047E498-ABE2-5A0F-BBC8-0DC96A14AF7A}' AND Type=1"
Confirm-AtlasRow "SELECT * FROM Component WHERE ComponentId='{7047E498-ABE2-5A0F-BBC8-0DC96A14AF7A}' AND Directory_='INSTALLFOLDER'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_='AtlasUpgradeDlg' AND Control_='Update' AND Event='EndDialog' AND Argument='Return'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_='AtlasUpgradeDlg' AND Control_='Back' AND Argument='InstallDirDlg'"
Confirm-AtlasRow "SELECT * FROM Control WHERE Dialog_='ExitDialog' AND Type='CheckBox' AND Property='WIXUI_EXITDIALOGOPTIONALCHECKBOX'"
Confirm-AtlasRow "SELECT * FROM Property WHERE Property='WIXUI_EXITDIALOGOPTIONALCHECKBOXTEXT'"
Confirm-AtlasRow "SELECT * FROM CustomAction WHERE Action='AddDesktopLink' AND Source='DesktopLink' AND Target='addLink'"
Confirm-AtlasRow "SELECT * FROM InstallExecuteSequence WHERE Action='RemoveDesktopLink'"
$update=Get-AtlasValue "SELECT Condition FROM ControlEvent WHERE Dialog_='InstallDirDlg' AND Control_='Next' AND Argument='AtlasUpgradeDlg'"
$link=Get-AtlasValue "SELECT Condition FROM ControlEvent WHERE Dialog_='ExitDialog' AND Control_='Finish' AND Argument='AddDesktopLink'"
foreach($table in 'InstallUISequence','InstallExecuteSequence'){
    $last=0
    $actions=@('FindRelatedProducts','AppSearch','RecoverInstallFolder','RestoreInstallFolder','SetINSTALLFOLDER','CostInitialize')
    if($table -eq 'InstallExecuteSequence'){$actions+=@('InstallInitialize','RemoveExistingProducts','InstallFiles','InstallFinalize')}
    foreach($action in $actions){
        $seq=[int](Get-AtlasValue "SELECT Sequence FROM $table WHERE Action='$action'")
        if($seq -le $last){throw "$table unexpected order at $action"}
        $last=$seq
    }
}
Confirm-AtlasRow "SELECT * FROM Control WHERE Dialog_ = 'InstallDirDlg' AND Type = 'PathEdit' AND Property = 'WIXUI_INSTALLDIR'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_ = 'InstallDirDlg' AND Control_ = 'ChangeFolder' AND Argument = 'BrowseDlg'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_ = 'InstallDirDlg' AND Event = 'SetTargetPath'"
Confirm-AtlasRow "SELECT * FROM Property WHERE Property = 'WIXUI_INSTALLDIR' AND Value = 'INSTALLFOLDER'"
Confirm-AtlasRow "SELECT * FROM Shortcut WHERE Shortcut = 'GuideShortcut'"
Confirm-AtlasRow "SELECT * FROM Shortcut WHERE Shortcut = 'EditorShortcut'"
$files=$db.OpenView('SELECT FileName FROM File')
$files.Execute()
$names = while($r=$files.Fetch()) { $r.StringData(1).Split('|')[-1] }
foreach ($name in 'AtlasWorkshop.exe','AtlasWorkshop.dll','coreclr.dll','WebView2Loader.dll','installed.flag','selection.webp','practice.js','lessons.js','cursors.js','gallery.js','gallery.css','device.js','touch.js','touch.css','recent.css','recent.js') {
    if ($name -notin $names) {throw "Missing $name"}
}
if (($names | Where-Object {$_ -match '\.atlas$|^recent-files\.json$|^startup.txt$|^check.png$|\.pdb$|\.log$'})) {throw 'Local files in package'}
foreach ($name in 'atlas.mjs','mcp.mjs','runtime.mjs','live.mjs') {
    if ($name -notin $names) {throw "Missing local driver file $name"}
}
# Playwright also ships index files. Check the two application directories explicitly.
foreach ($dir in 'web','guide') {
    $id=Get-AtlasValue "SELECT Directory FROM Directory WHERE DefaultDir='$dir'"
    $view=$db.OpenView("SELECT File.FileName FROM File, Component WHERE File.Component_=Component.Component AND Component.Directory_='$id'")
    $view.Execute()
    $entries=while ($r=$view.Fetch()) {$r.StringData(1).Split('|')[-1]}
    $view.Close()
    if ('index.html' -notin $entries) {throw "Missing index.html in $dir"}
}
$conditions = $db.OpenView("SELECT Condition FROM InstallExecuteSequence WHERE Action = 'SetINSTALLFOLDER'")
$conditions.Execute()
$condition=$conditions.Fetch().StringData(1)
$s=$installer.OpenPackage($path,1)
if ($s.DoAction('AppSearch') -ne 1) {throw 'AppSearch failed'}
$s.Property('WIXUI_INSTALLDIR_VALID')='1'
if ($s.EvaluateCondition($update) -ne 0 -or $s.EvaluateCondition($link) -ne 0) {throw 'Fresh install must not upgrade or add a desktop shortcut automatically'}
$s.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')='1'
if ($s.EvaluateCondition($link) -ne 1) {throw 'Desktop shortcut opt-in failed'}
$s.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')=''
$s.Property('PREVIOUSDIR')=''
if ($s.Property('ATLASDRIVE')) {
    if ($s.EvaluateCondition($condition) -ne 1 -or $s.DoAction('SetINSTALLFOLDER') -ne 1) {throw 'Default location failed'}
    $expected='D:\Program Files\AtlasWorkshop\'
} else {
    $expected=Join-Path $env:ProgramFiles 'AtlasWorkshop\'
}
foreach ($action in 'CostInitialize','FileCost','CostFinalize') {
    if ($s.DoAction($action) -ne 1) {throw "Costing failed: $action"}
}
if ($s.TargetPath('INSTALLFOLDER') -ne $expected) {throw "Unexpected default: $($s.TargetPath('INSTALLFOLDER'))"}
$choice=Join-Path $env:LOCALAPPDATA 'Atlas Test\地图工具\'
$s.TargetPath('INSTALLFOLDER')=$choice
if ($s.TargetPath('INSTALLFOLDER') -ne $choice -or $s.EvaluateCondition($condition) -ne 0) {throw 'Custom folder was overridden'}
foreach($source in 'registry','component','override','orphan'){
    # Only one Windows Installer session may be open in a process at a time.
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($s)
    $s=$installer.OpenPackage($path,1)
    $s.Property('WIXUI_INSTALLDIR_VALID')='1'
    if($s.DoAction('AppSearch') -ne 1){throw 'AppSearch failed'}
    if($source -ne 'orphan'){$s.Property('WIX_UPGRADE_DETECTED')='{9CC96BC3-4891-4D0F-ADB4-3CA4BBBE4651}'}
    $s.Property('COMPONENTDIR')=$choice
    $s.Property('PREVIOUSDIR')=if($source -eq 'component'){''}else{$choice}
    if($source -eq 'registry'){$s.Property('COMPONENTDIR')='C:\Fallback\'}
    if($source -eq 'override'){$s.Property('INSTALLFOLDER')='C:\Selected\'}
    foreach($action in 'RecoverInstallFolder','RestoreInstallFolder','SetINSTALLFOLDER'){
        $test=Get-AtlasValue "SELECT Condition FROM InstallExecuteSequence WHERE Action='$action'"
        if($s.EvaluateCondition($test) -eq 1 -and $s.DoAction($action) -ne 1){throw "$action failed"}
    }
    foreach($action in 'CostInitialize','FileCost','CostFinalize'){
        if($s.DoAction($action) -ne 1){throw "Costing failed: $action"}
    }
    $want=switch($source){override{'C:\Selected\'} orphan{$expected} default{$choice}}
    if($s.TargetPath('INSTALLFOLDER') -ne $want){throw "Wrong path for $source - $($s.TargetPath('INSTALLFOLDER'))"}
    if($s.EvaluateCondition($update) -ne [int]($source -ne 'orphan')){throw "Wrong update route for $source"}
    if($s.EvaluateCondition($link) -ne [int]($source -eq 'override')){throw "Wrong desktop link route for $source"}
    $s.Property('WIXUI_EXITDIALOGOPTIONALCHECKBOX')='1'
    if($s.EvaluateCondition($link) -ne 1){throw 'Cannot opt into desktop shortcut after upgrade'}
    $s.Property('WIXUI_INSTALLDIR_VALID')='0'
    if($s.EvaluateCondition($update) -ne 0){throw 'Invalid destination passed validation'}
}
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($s)
Write-Output "PASS v$version, $($names.Count) files, opt-in shortcut, editable destination, $expected and simulated upgrade paths"
