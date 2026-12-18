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
    readonly bool verify,paintWorkspace;
    bool dirty,ready,exitApproved;
    TaskCompletionSource<bool>? closingBackup;
    string? driver;
    string? lastPath;
    readonly RecentFiles recent=new(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AtlasWorkshop"));
    (string Token, string File)? opening;
    protected override bool ShowWithoutActivation => verify;
    Icon? captionIcon,taskIcon;
    [DllImport("user32.dll",EntryPoint="SendMessageW")]
    static extern nint SendIcon(nint window,uint msg,nint size,nint icon);
    [DllImport("user32.dll")]
    static extern int GetSystemMetricsForDpi(int index,uint dpi);
    void RefreshWindowIcons()
    {
        if(!IsHandleCreated)return;
        void SetIcon(ref Icon? target,int metric,int kind)
        {
            int pixels=GetSystemMetricsForDpi(metric,(uint)DeviceDpi);
            using var stream=typeof(Workspace).Assembly.GetManifestResourceStream("AtlasWorkshop.ico")!;
            var next=new Icon(stream,pixels,pixels);
            // WM_SETICON retains the handle. Keep both native sizes alive until replaced.
            SendIcon(Handle,0x80,kind,next.Handle);
            target?.Dispose();
            target=next;
        }
        SetIcon(ref captionIcon,49,0); // SM_CXSMICON, ICON_SMALL
        SetIcon(ref taskIcon,11,1);    // SM_CXICON, ICON_BIG
    }
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        RefreshWindowIcons();
    }
    protected override void OnDpiChanged(DpiChangedEventArgs e)
    {
        base.OnDpiChanged(e);
        RefreshWindowIcons();
    }
    protected override void OnHandleDestroyed(EventArgs e)
    {
        base.OnHandleDestroyed(e);
        captionIcon?.Dispose();captionIcon=null;
        taskIcon?.Dispose();taskIcon=null;
    }
    public Workspace(string[] args)
    {
        Text=$"Atlas Workshop {Application.ProductVersion}  ·  绘图室";MinimumSize=new Size(920,640);ClientSize=new Size(1480,960);
        verify=args.Contains("--verify");
        paintWorkspace=args.Contains("--paint");
        source=args.FirstOrDefault(p=>p.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase));
        if(source==null&&paintWorkspace)
        {
            var start=Path.Combine(AppContext.BaseDirectory,"startup.txt");
            if(File.Exists(start))
            {
                string name=File.ReadAllText(start).Trim();
                if(name==Path.GetFileName(name)&&name.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase))
                    source=Path.Combine(AppContext.BaseDirectory,name);
            }
        }
        if(source!=null&&File.Exists(source))lastPath=Path.GetDirectoryName(Path.GetFullPath(source));
        if(!verify)WindowState=FormWindowState.Maximized;
        else {ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Location=new Point(-16000,-16000);}
        Controls.Add(web);Shown+=Init;FormClosed+=(_,_)=>{tablet.Dispose();web.Dispose();};
        Activated+=(_,_)=>SetTabletFocus(true);
        Deactivate+=(_,_)=>SetTabletFocus(false);
        FormClosing+=OnWorkshopClosing;
    }
    async void OnWorkshopClosing(object? sender,FormClosingEventArgs e)
    {
        if(verify||exitApproved||!dirty)return;
        e.Cancel=true;
        if(closingBackup!=null||MessageBox.Show(this,"将未保存的修改备份到「恢复的」后关闭？已保存作品不受影响。","绘图室",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        closingBackup=new(TaskCreationOptions.RunContinuationsAsynchronously);
        try{
            Send(new{type="backupExit"});
            exitApproved=await closingBackup.Task.WaitAsync(TimeSpan.FromSeconds(30));
        }
        catch(Exception ex){Log(ex.Message);}
        finally{closingBackup=null;}
        if(IsDisposed)return;
        if(exitApproved)Close();
        else MessageBox.Show(this,"备份未完成，画布仍然打开。请先另存工程。","绘图室");
    }
    void Send(object data)=>web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data));
    void SendRecent()=>Send(new{type="recent",items=recent.Read().Select(i=>new{
        id=i.Id,name=Path.GetFileName(i.Path),folder=Path.GetDirectoryName(i.Path),time=i.Time
    })});
    void Remember(string path)
    {
        lastPath=Path.GetDirectoryName(path);
        if(verify)return;
        try {recent.Remember(path);}
        catch(Exception){Send(new{type="error",text="工程操作成功，但无法写入最近文件记录。"});}
    }
    async Task OpenProject(string path,bool paint=false,string? request=null)
    {
        var token=Guid.NewGuid().ToString("N");
        opening=(token,path);
        try
        {
            string data=await File.ReadAllTextAsync(path);
            if(opening?.Token==token)Send(new{type="loaded",data,paintWorkspace=paint,token,request});
        }
        catch(IOException) when(!File.Exists(path))
        {
            if(opening?.Token==token)Send(new{type="error",text="找不到原文件，可能已移动或磁盘未连接。请重新选择工程。"});
        }
    }
    void Log(string msg){if(verify)File.AppendAllText(Path.Combine(AppContext.BaseDirectory,"check.log"),msg+Environment.NewLine);}
    // The vendor DLL can show a blocking native dialog even on the first WTInfo call.
    // Only an explicit WinTab selection in this session may enter that DLL.
    void SelectDriver(string? request)
    {
        string next=request switch {
            "wintab" when ready&&!verify=>"wintab",
            "off"=>"off", "ink"=>"ink", _=>"auto"
        };
        if(next==driver)return;
        if(driver=="wintab")tablet.Dispose();
        driver=next;
        string state=next switch {
            "wintab"=>tablet.Start(Handle),
            "off"=>"鼠标 · 固定笔径",
            _=>"Windows Ink / 标准笔事件"
        };
        if(next=="wintab"&&!tablet.Connected)driver="auto";
        Send(new{type="status",text=state,driver});Log(state);
    }
    void SetTabletFocus(bool active)
    {
        if(driver!="wintab"||!tablet.Connected||tablet.Activate(active))return;
        SelectDriver("auto");
        Send(new{type="error",text="WinTab 连接中断，已切回标准笔输入"});
    }
    async void Init(object? sender,EventArgs e)
    {
        try
        {
            string userProfile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AtlasWorkshop","View");
            string dir=File.Exists(Path.Combine(AppContext.BaseDirectory,"installed.flag"))?userProfile:Path.Combine(AppContext.BaseDirectory,".atlas-local");
            try { Directory.CreateDirectory(dir); }
            catch(UnauthorizedAccessException)
            {
                dir=userProfile;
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
                if(ext is not (".atlas" or ".svg" or ".png" or ".geojson" or ".asc" or ".csv" or ".json"))a.Cancel=true;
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
#if ATLAS_AUTOMATION
                    if(Collaboration.Available)Send(new{type="collaboration",version=Application.ProductVersion});
#endif
                    if(source!=null)await OpenProject(source,paintWorkspace);
                    if(verify)await Verify();
                    break;
#if ATLAS_AUTOMATION
                case "collaboration":
                    if(!verify&&ready){
                        var result=await Collaboration.Run(this,obj.GetProperty("action").GetString());
                        if(!IsDisposed&&result!=null)Send(new{type="collaborationResult",text=result});
                    }
                    break;
#endif
                case "recentList":SendRecent();break;
                case "recentRemove":
                    recent.Remove(obj.GetProperty("id").GetString()??"");SendRecent();break;
                case "recentClear":
                    recent.Clear();SendRecent();break;
                case "recentOpen":
                    await OpenProject(recent.Resolve(obj.GetProperty("id").GetString()),request:obj.GetProperty("request").GetString());
                    break;
                case "projectOpened":
                    // Only a successful editor validation can add an item. File paths
                    // come from WebView2's picker/drop objects or a host-issued token.
                    if(obj.TryGetProperty("token",out var token))
                    {
                        if(opening is { } pending&&pending.Token==token.GetString())
                        {
                            opening=null;
                            Remember(pending.File);
                        }
                    }
                    else if(e.AdditionalObjects.FirstOrDefault() is CoreWebView2File file && !string.IsNullOrEmpty(file.Path))
                        Remember(file.Path);
                    break;
                case "dirty":dirty=obj.GetProperty("value").GetBoolean();break;
                case "backupExit":closingBackup?.TrySetResult(obj.GetProperty("ok").GetBoolean());break;
                case "driver":
                    SelectDriver(obj.GetProperty("value").GetString());break;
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
                        Remember(dest);
                    }break;
            }
        }
        catch(Exception ex){Log(ex.ToString());Send(new{type="error",text=ex.Message});if(verify)Close();}
    }
    async Task Verify()
    {
        await Task.Delay(1200);
        Log($"WinTab native context: {tablet.Connected}");
        Log(await web.ExecuteScriptAsync("JSON.stringify([doc.title,doc.features.length,doc.regions.length,W,H,tablet.driver,penStatus])"));
        var screen=await web.ExecuteScriptAsync("$('gallery').open ? 'library' : 'editor'");
        if(source!=null)
        {
            var tabletCheck=await web.ExecuteScriptAsync("""
                (()=>{
                  const mode=atlasDevice.touch,original=doc,history=past;
                  try{
                    atlasTouch.setMode(true,false);
                    const tablet=document.querySelector('.padDock').offsetWidth>0 &&
                      getComputedStyle(document.querySelector('.padStrip')).flexDirection==='row' &&
                      document.querySelector('.padTop button.padExtra').offsetWidth>0;
                    atlasTouch.setMode(false,false);
                    return tablet && document.querySelector('.toPad').offsetWidth>0 && doc===original && history===past;
                  }finally{atlasTouch.setMode(mode,false)}
                })()
                """);
            Log("Tablet layout: "+tabletCheck);
            if(tabletCheck!="true"){Log("Layout check failed");Close();return;}
        }
        Log("Screen: "+screen);
        if(screen!=(source==null?"\"library\"":"\"editor\"")){Log("Unexpected start screen");Close();return;}
#if ATLAS_AUTOMATION
        if(source==null&&Collaboration.Available){
            var actions=await web.ExecuteScriptAsync("""
                (()=>{
                  if(document.documentElement.classList.contains('touch'))document.getElementById('galleryMore').click();
                  const list=[...document.querySelectorAll('.galleryOther button, .galleryOptions button')];
                  list.find(b=>b.textContent==='本地协作…')?.click();
                  return document.querySelectorAll('dialog.collaborationOptions[open] > button').length;
                })()
                """);
            Log("Collaboration actions: "+actions);
            if(actions!="3"){Log("Missing collaboration entry");Close();return;}
        }
#endif
        await using var output=File.Create(Path.Combine(AppContext.BaseDirectory,"check.png"));
        await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
        Log("OK");Close();
    }
    protected override void WndProc(ref Message m)
    {
        if(m.Msg==Tablet.Message&&ready&&driver=="wintab"&&tablet.Read(m.LParam,m.WParam) is double force)
            Send(new{type="pressure",value=force});
        base.WndProc(ref m);
    }
}
