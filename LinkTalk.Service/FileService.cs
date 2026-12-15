using System.Text.Json;

namespace LinkTalk.Service;

// Single writer per data directory. Temp files stay on the same volume as the target.
public sealed class FileService : IDisposable
{
    readonly string root;
    readonly FileStream lease;

    public FileService(string path)
    {
        root = path;
        foreach (var folder in new[] { "rooms", "notes" })
        {
            var pathName = Path.Combine(root, folder);
            if (OperatingSystem.IsWindows()) Directory.CreateDirectory(pathName);
            else Directory.CreateDirectory(pathName, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }
        lease = File.Open(Path.Combine(root, "server.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
    }

    public IEnumerable<string> Rooms() =>
        Directory.EnumerateFiles(Path.Combine(root, "rooms"), "*.json").Select(p => Path.GetRelativePath(root, p));

    public IEnumerable<string> PrivateRooms(HashSet<int> ids)
    {
        // Include unfinished writes, but never select global.json or unrelated files.
        foreach (var path in Directory.EnumerateFiles(Path.Combine(root, "rooms"), "*-*.json*"))
        {
            var file = Path.GetFileName(path);
            if (file.EndsWith(".tmp", StringComparison.Ordinal)) file = file[..^4];
            if (!file.EndsWith(".json", StringComparison.Ordinal)) continue;
            var pair = Path.GetFileNameWithoutExtension(file).Split('-');
            if (pair.Length == 2 && int.TryParse(pair[0], out var a) && int.TryParse(pair[1], out var b)
                && (ids.Contains(a) || ids.Contains(b)))
                yield return Path.Combine("rooms", file);
        }
    }

    public void Delete(string name)
    {
        var path = Path.Combine(root, name);
        File.Delete(path + ".tmp");
        File.Delete(path);
    }

    public T Read<T>(string name, T fallback)
    {
        var path = Path.Combine(root, name);
        if (!File.Exists(path)) return fallback;
        using var stream = File.OpenRead(path);
        return JsonSerializer.Deserialize<T>(stream) ?? throw new InvalidDataException(name);
    }

    public void Save<T>(string name, T value)
    {
        var path = Path.Combine(root, name);
        var temp = path + ".tmp";
        var options = new FileStreamOptions { Mode = FileMode.Create, Access = FileAccess.Write, Share = FileShare.None };
        if (!OperatingSystem.IsWindows()) options.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        using (var stream = new FileStream(temp, options))
        {
            JsonSerializer.Serialize(stream, value);
            stream.Flush(true);
        }
        File.Move(temp, path, true);
    }

    public void Dispose() => lease.Dispose();
}
