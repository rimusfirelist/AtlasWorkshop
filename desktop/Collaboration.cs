#if ATLAS_AUTOMATION
using System.Diagnostics;
using System.Text.Json;

namespace AtlasWorkshop;

// Enabled in builds with the bundled local driver.
// File and folder arguments always come from native, user-operated pickers.
internal static class Collaboration
{
    static readonly string Root=AppContext.BaseDirectory;
    static readonly string Node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
    static readonly string Entry=Path.Combine(Root,"automation","atlas.mjs");
    static readonly string ExampleDir=Directory.Exists(Path.Combine(Root,"Collaboration"))
        ?Path.Combine(Root,"Collaboration"):Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
    internal static bool Available=>File.Exists(Node)&&File.Exists(Entry);

    internal static async Task<string?> Run(Form owner,string? action)
    {
        if(!Available)throw new InvalidOperationException("找不到本地协作组件");
        if(action is "config" or "readonly")
        {
            using var folder=new FolderBrowserDialog{
                Description="仅选择允许 AI 访问的地图目录",UseDescriptionForTitle=true,InitialDirectory=ExampleDir
            };
            if(folder.ShowDialog(owner)!=DialogResult.OK)return null;
            var args=new List<string>{Entry,"mcp","--root",folder.SelectedPath};
            if(action=="readonly")args.Add("--readonly");
            Clipboard.SetText(JsonSerializer.Serialize(new {mcpServers=new {atlas=new { command=Node,args }}},
                new JsonSerializerOptions{WriteIndented=true}));
            return action=="readonly"?"已复制只读 MCP 配置":"已复制读写 MCP 配置";
        }
        if(action!="live")return null;
        using var file=new OpenFileDialog{Title="选择要实时编辑的工程",InitialDirectory=ExampleDir,
            Filter="Atlas Workshop 工程 (*.atlas)|*.atlas",CheckFileExists=true,Multiselect=false};
        if(file.ShowDialog(owner)!=DialogResult.OK||!file.FileName.EndsWith(".atlas",StringComparison.OrdinalIgnoreCase))return null;
        var start=new ProcessStartInfo(Node){UseShellExecute=false,CreateNoWindow=true,
            WorkingDirectory=Root,ArgumentList={Entry,"live",file.FileName},RedirectStandardError=true};
        using var child=Process.Start(start)??throw new IOException("无法启动协作画布");
        var output=child.StandardError.ReadToEndAsync();
        await child.WaitForExitAsync();
        var text=await output;
        if(child.ExitCode!=0)throw new IOException("协作窗口启动失败 · "+text.Split('\n')[0]);
        return "协作窗口已关闭";
    }
}
#endif
