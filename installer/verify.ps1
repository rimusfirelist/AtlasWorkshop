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
Confirm-AtlasRow "SELECT * FROM Control WHERE Dialog_ = 'InstallDirDlg' AND Type = 'PathEdit' AND Property = 'WIXUI_INSTALLDIR'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_ = 'InstallDirDlg' AND Control_ = 'ChangeFolder' AND Argument = 'BrowseDlg'"
Confirm-AtlasRow "SELECT * FROM ControlEvent WHERE Dialog_ = 'InstallDirDlg' AND Event = 'SetTargetPath'"
Confirm-AtlasRow "SELECT * FROM Property WHERE Property = 'WIXUI_INSTALLDIR' AND Value = 'INSTALLFOLDER'"
Confirm-AtlasRow "SELECT * FROM Shortcut WHERE Shortcut = 'GuideShortcut'"
Confirm-AtlasRow "SELECT * FROM Shortcut WHERE Shortcut = 'EditorShortcut'"
$files=$db.OpenView('SELECT FileName FROM File')
$files.Execute()
$names = while($r=$files.Fetch()) { $r.StringData(1).Split('|')[-1] }
foreach ($name in 'AtlasWorkshop.exe','AtlasWorkshop.dll','coreclr.dll','WebView2Loader.dll','installed.flag','selection.webp','practice.js','lessons.js','cursors.js') {
    if ($name -notin $names) {throw "Missing $name"}
}
if (($names | Where-Object {$_ -match '\.atlas$|^startup.txt$|^check.png$|\.pdb$|\.log$'})) {throw 'Local files in package'}
if (($names | Where-Object {$_ -eq 'index.html'}).Count -ne 2) {throw 'Missing editor or manual'}
$conditions = $db.OpenView("SELECT Condition FROM InstallExecuteSequence WHERE Action = 'SetINSTALLFOLDER'")
$conditions.Execute()
$condition=$conditions.Fetch().StringData(1)
$s=$installer.OpenPackage($path,1)
if ($s.DoAction('AppSearch') -ne 1) {throw 'AppSearch failed'}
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
Write-Output "PASS $($names.Count) files, shortcuts, editable destination, $expected and custom path"
