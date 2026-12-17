using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;

[assembly: DefaultDllImportSearchPaths(DllImportSearchPath.System32 | DllImportSearchPath.AssemblyDirectory)]
namespace AtlasWorkshop;
internal static class Program
{
    [STAThread] static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Workspace(args));
    }
}
sealed class Workspace : Form
{
    const string Page="https://workshop.invalid/index.html";
    readonly WebView2 web=new(){ Dock=DockStyle.Fill, DefaultBackgroundColor=Color.FromArgb(28,36,43) };
    readonly Tablet tablet=new();
    readonly string? source;
    readonly bool verify;
    bool dirty,ready;
    string driver="ink";
    string? lastPath;
    protected override bool ShowWithoutActivation => verify;
    public Workspace(string[] args)
    {
        Text="Atlas Workshop 0.5   ·   绘图室（开发中）";MinimumSize=new Size(920,640);ClientSize=new Size(1480,960);
        verify=args.Contains("--verify");
        source=args.FirstOrDefault(p=>p.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase));
        if(source==null)
        {
            var start=Path.Combine(AppContext.BaseDirectory,"startup.txt");
            if(File.Exists(start))
            {
                string name=File.ReadAllText(start).Trim();
                if(name==Path.GetFileName(name)&&name.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase))
                    source=Path.Combine(AppContext.BaseDirectory,name);
            }
        }
        if(!verify)WindowState=FormWindowState.Maximized;
        else {ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Location=new Point(-16000,-16000);}
        Controls.Add(web);Shown+=Init;FormClosed+=(_,_)=>{tablet.Dispose();web.Dispose();};
        Activated+=(_,_)=>tablet.Activate(true);
        Deactivate+=(_,_)=>tablet.Activate(false);
        FormClosing+=(_,e)=>{if(!verify&&dirty&&MessageBox.Show(this,"还有未保存的修改。仍要关闭吗？","绘图室",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)e.Cancel=true;};
    }
    void Send(object data)=>web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data));
    void Log(string msg){if(verify)File.AppendAllText(Path.Combine(AppContext.BaseDirectory,"check.log"),msg+Environment.NewLine);}
    async void Init(object? sender,EventArgs e)
    {
        try
        {
            string dir=Path.Combine(AppContext.BaseDirectory,".atlas-local");
            try { Directory.CreateDirectory(dir); }
            catch(UnauthorizedAccessException)
            {
                dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AtlasWorkshop","View");
                Directory.CreateDirectory(dir);
            }
            Log($"Profile created · {Handle} / {web.Handle} / {web.Visible} / {web.Width}");
            var env=await CoreWebView2Environment.CreateAsync(null,dir);
            Log("Runtime "+env.BrowserVersionString);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("workshop.invalid",Path.Combine(AppContext.BaseDirectory,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsPinchZoomEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.NavigationStarting+=(_,a)=>{if(a.Uri!=Page||ready&&dirty)a.Cancel=true;};
            core.NewWindowRequested+=(_,a)=>a.Handled=true;
            core.PermissionRequested+=(_,a)=>a.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(_,a)=>{
                var ext=Path.GetExtension(a.ResultFilePath).ToLowerInvariant();
                if(ext is not (".svg" or ".png" or ".geojson" or ".asc" or ".csv" or ".json"))a.Cancel=true;
                else
                {
                    using var picker=new SaveFileDialog{FileName=Path.GetFileName(a.ResultFilePath),OverwritePrompt=true};
                    picker.DefaultExt=ext.TrimStart('.');
                    picker.Filter=$"{ext} (*{ext})|*{ext}";
                    if(picker.ShowDialog(this)==DialogResult.OK&&string.Equals(Path.GetExtension(picker.FileName),ext,StringComparison.OrdinalIgnoreCase)){a.ResultFilePath=picker.FileName;a.Handled=true;}else a.Cancel=true;
                }
            };
            core.WebMessageReceived+=OnMessage;
            core.Navigate(Page);
        }
        catch(Exception ex){Log(ex.ToString());if(!verify)MessageBox.Show("请确认已安装 Microsoft Edge WebView2 Runtime。\n"+ex.Message);Close();}
    }
    async void OnMessage(object? sender,CoreWebView2WebMessageReceivedEventArgs e)
    {
        if(e.Source!=Page)return;
        try
        {
            using var json=JsonDocument.Parse(e.WebMessageAsJson);
            var obj=json.RootElement;
            switch(obj.GetProperty("cmd").GetString())
            {
                case "ready":
                    if(ready)return;
                    ready=true;
                    if(source!=null&&File.Exists(source))
                    {
                        var text=await File.ReadAllTextAsync(source);
                        Send(new{type="loaded",data=text});
                    }
                    if(verify)await Verify();
                    break;
                case "dirty":dirty=obj.GetProperty("value").GetBoolean();break;
                case "driver":
                    driver=obj.GetProperty("value").GetString()??"auto";
                    tablet.Dispose();
                    var state=driver is "auto" or "wintab"?tablet.Start(Handle):"标准笔事件";
                    Send(new{type="status",text=state});Log(state);break;
                case "save":
                    var name=Path.GetFileName(obj.GetProperty("name").GetString());
                    using(var pick=new SaveFileDialog{FileName=name,Filter="Atlas Workshop 工程 (*.atlas)|*.atlas",AddExtension=true,DefaultExt="atlas",OverwritePrompt=true,InitialDirectory=lastPath})
                    {
                        if(pick.ShowDialog(this)!=DialogResult.OK)return;
                        var dest=pick.FileName??throw new IOException("无效的文件名");lastPath=Path.GetDirectoryName(dest);
                        if(!dest.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("请用 .atlas 扩展名保存工程。");
                        string temp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
                        await File.WriteAllTextAsync(temp,obj.GetProperty("data").GetString());
                        File.Move(temp,dest,true);
                        Send(new{type="saved",name=Path.GetFileName(dest)});
                    }break;
            }
        }
        catch(Exception ex){Log(ex.ToString());Send(new{type="error",text=ex.Message});if(verify)Close();}
    }
    async Task Verify()
    {
        await Task.Delay(1200);
        Log(await web.ExecuteScriptAsync("JSON.stringify([doc.title,doc.features.length,doc.regions.length,W,H,tablet.driver,penStatus])"));
        await using var output=File.Create(Path.Combine(AppContext.BaseDirectory,"check.png"));
        await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
        Log("OK");Close();
    }
    protected override void WndProc(ref Message m)
    {
        if(m.Msg==Tablet.Message&&ready&&tablet.Read(m.LParam,m.WParam) is double force)
            Send(new{type="pressure",value=force});
        base.WndProc(ref m);
    }
}
