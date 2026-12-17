using System.Text.Json;

namespace AtlasWorkshop;

// Keep paths per Windows user, outside the install directory and the .atlas format.
// Reopen requests from the editor carry only IDs previously issued by this host.
internal sealed class RecentFiles(string directory)
{
    internal record Entry(string Id, string Path, long Time);
    const int Limit = 10;
    readonly string file = Path.Combine(directory, "recent-files.json");

    static bool Supported(string path) =>
        Path.IsPathFullyQualified(path) &&
        (path.EndsWith(".atlas", StringComparison.OrdinalIgnoreCase) ||
         path.EndsWith(".json", StringComparison.OrdinalIgnoreCase));

    internal List<Entry> Read()
    {
        if (!File.Exists(file)) return [];
        try
        {
            var items = JsonSerializer.Deserialize<List<Entry?>>(File.ReadAllText(file)) ?? [];
            return items.OfType<Entry>().Where(i => Guid.TryParseExact(i.Id, "N", out _) &&
                !string.IsNullOrEmpty(i.Path) && Supported(i.Path))
                .DistinctBy(i => i.Path, StringComparer.OrdinalIgnoreCase).Take(Limit).ToList();
        }
        catch (JsonException) { return []; }
    }

    internal string Resolve(string? id) => Read().FirstOrDefault(i => i.Id == id)?.Path
        ?? throw new IOException("这条记录已被移除，请重新选择工程文件。");

    internal void Remember(string path)
    {
        path = Path.GetFullPath(path);
        if (!Supported(path)) return;
        Change(items => {
            var found = items.Find(i => string.Equals(i.Path, path, StringComparison.OrdinalIgnoreCase));
            if (found != null) items.Remove(found);
            items.Insert(0, new Entry(found?.Id ?? Guid.NewGuid().ToString("N"), path, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()));
        });
    }

    internal void Remove(string id) => Change(items => items.RemoveAll(i => i.Id == id));
    internal void Clear() => Change(items => items.Clear());

    void Change(Action<List<Entry>> edit)
    {
        using var mutex = new Mutex(false, @"Local\AtlasWorkshop.RecentFiles");
        try { if (!mutex.WaitOne(1000)) throw new IOException("最近文件列表正忙。"); }
        catch (AbandonedMutexException) { /* A previous process exited during a write. */ }
        try
        {
            var items = Read();
            edit(items);
            if (items.Count == 0) { File.Delete(file); return; }
            Directory.CreateDirectory(directory);
            var temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllText(temp, JsonSerializer.Serialize(items.Take(Limit)));
                File.Move(temp, file, true);
            }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        finally { mutex.ReleaseMutex(); }
    }
}
