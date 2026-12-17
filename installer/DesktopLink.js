// Windows Installer runs this embedded script as the interactive user.
// Resolve the redirected desktop at run time, never the public desktop.
var linkMarker = "Atlas Workshop (desktop shortcut)";
function updateLink(shell, fs, desktop, folder, previous, create, remove) {
    var target = fs.BuildPath(folder, "AtlasWorkshop.exe");
    var oldTarget = previous ? fs.BuildPath(previous, "AtlasWorkshop.exe") : target;
    var available = "";
    for (var n = 1; n <= 20; ++n) {
        var path = fs.BuildPath(desktop, "Atlas Workshop" + (n === 1 ? "" : " (" + n + ")") + ".lnk");
        if (!fs.FileExists(path)) {
            if (!available) available = path;
            continue;
        }
        var link = shell.CreateShortcut(path);
        var current = link.TargetPath.toLowerCase();
        if (link.Description !== linkMarker || link.Arguments !== "") {
            if (!remove && current === target.toLowerCase() && !link.Arguments) return;
            continue;
        }
        if (current !== target.toLowerCase() && current !== oldTarget.toLowerCase()) continue;
        if (remove) {
            if (current === target.toLowerCase()) fs.DeleteFile(path, false);
            return;
        }
        if (current === target.toLowerCase()) return;
        available = path;
        create = true; // An owned shortcut follows an upgrade to a new directory.
        break;
    }
    if (create && available && fs.FileExists(target)) {
        var shortcut = shell.CreateShortcut(available);
        shortcut.TargetPath = target;
        shortcut.WorkingDirectory = folder;
        shortcut.IconLocation = target + ",0";
        shortcut.Description = linkMarker;
        shortcut.Save();
    }
}
function applyDesktopChoice(remove) {
    var shell = new ActiveXObject("WScript.Shell");
    var fs = new ActiveXObject("Scripting.FileSystemObject");
    updateLink(shell, fs, shell.SpecialFolders("Desktop"), Session.TargetPath("INSTALLFOLDER"),
        Session.Property("PREVIOUSDIR"), Session.Property("WIXUI_EXITDIALOGOPTIONALCHECKBOX") === "1", remove);
    return 1;
}
function addLink() { return applyDesktopChoice(false); }
function removeLink() { return applyDesktopChoice(true); }
