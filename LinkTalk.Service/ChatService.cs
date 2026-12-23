using LinkTalk.Entity;

namespace LinkTalk.Service;

// Calls are serialized by the business layer. Arrays are replaced, never mutated after publication.
public sealed class ChatService
{
    readonly FileService files;
    readonly NoteService notes;
    const string DeletionFile = "pending-delete.json";
    HashSet<int> pending = [];
    int lastUserId;
    readonly Dictionary<string, MessageEntity[]> rooms = new();
    long lastId;
    public SettingsEntity Settings { get; private set; }
    public UserEntity[] Users { get; private set; }
    public SessionEntity[] Sessions { get; private set; }

    public ChatService(FileService files, NoteService notes)
    {
        this.files = files;
        this.notes = notes;
        Users = files.Read<UserEntity[]>("users.json", []);
        lastUserId = Math.Max(files.Read("last-user-id.json", 0), Users.Select(u => u.Id).DefaultIfEmpty().Max());
        if (Users.Any(u => u.Admin && u.Name != "管理员") || Users.Count(u => u.Admin) > 1)
        {
            var owner = Users.First(u => u.Admin && u.Enabled);
            SaveUsers(Users.Select(u => !u.Admin ? u : u.Id == owner.Id
                ? u with { Name = "管理员" }
                : u with { Admin = false, Version = u.Version + 1 }).ToArray());
        }
        Sessions = files.Read<SessionEntity[]>("sessions.json", []);
        // Older versions allowed multiple logins. The last session written wins.
        var latest = Sessions.GroupBy(s => s.UserId).Select(g => g.Last()).ToArray();
        if (latest.Length != Sessions.Length) SaveSessions(latest);
        Settings = files.Read("settings.json", new SettingsEntity());
        if (Settings.HistoryLimit is < 1 or > 5000) throw new InvalidDataException("HistoryLimit 超出范围");
        if (Settings.NoteLimit is < 1 or > 5000) throw new InvalidDataException("NoteLimit 超出范围");
        foreach (var file in files.Rooms())
        {
            var messages = files.Read<MessageEntity[]>(file, []);
            rooms[file] = messages;
            if (messages.Length > 0) lastId = Math.Max(lastId, messages[^1].Id);
        }
        pending = files.Read<HashSet<int>>(DeletionFile, []);
        FinishDeletion();
        TrimRooms();
    }

    public int NextUserId => checked(lastUserId + 1);

    public void SaveUsers(UserEntity[] users)
    {
        files.Save("users.json", users);
        Users = users;
        lastUserId = Math.Max(lastUserId, users.Select(u => u.Id).DefaultIfEmpty().Max());
    }

    public void SaveSessions(SessionEntity[] sessions)
    {
        files.Save("sessions.json", sessions);
        Sessions = sessions;
    }

    public void DeleteUsers(HashSet<int> ids)
    {
        // Persist the high-water mark before removing any users, including the highest ID.
        files.Save("last-user-id.json", lastUserId);
        files.Save(DeletionFile, ids);
        pending = ids;
        FinishDeletion();
    }

    // A crash can interrupt a multi-file deletion. All steps can safely run again.
    public void FinishDeletion()
    {
        if (pending.Count == 0) return;
        if (Users.Any(u => u.Admin && pending.Contains(u.Id)) || pending.Any(id => id <= 0))
            throw new InvalidDataException("删除记录无效");
        SaveSessions(Sessions.Where(s => !pending.Contains(s.UserId)).ToArray());
        foreach (var id in pending) notes.Remove(id);
        foreach (var path in files.PrivateRooms(pending).Distinct().ToArray())
        {
            files.Delete(path);
            rooms.Remove(path);
        }
        SaveUsers(Users.Where(u => !pending.Contains(u.Id)).ToArray());
        files.Delete(DeletionFile);
        pending = [];
    }

    static string Key(int me, int peer) => Path.Combine("rooms",
        peer == 0 ? "global.json" : $"{Math.Min(me, peer)}-{Math.Max(me, peer)}.json");

    public MessageEntity[] History(int me, int peer) => rooms.GetValueOrDefault(Key(me, peer)) ?? [];
    public MessageEntity[][] Snapshot() => rooms.Values.ToArray();

    public MessageEntity Append(int from, int to, string text, Guid? requestId)
    {
        var now = DateTimeOffset.UtcNow;
        lastId = Math.Max(lastId + 1, now.ToUnixTimeMilliseconds());
        var msg = new MessageEntity(lastId, from, to, text, now, requestId);
        var next = History(from, to).TakeLast(Settings.HistoryLimit - 1).Append(msg).ToArray();
        var key = Key(from, to);
        files.Save(key, next);
        rooms[key] = next;
        return msg;
    }

    public void ChangeLimits(SettingsEntity settings)
    {
        files.Save("settings.json", settings);
        Settings = settings;
        TrimRooms();
    }

    void TrimRooms()
    {
        foreach (var key in rooms.Keys.ToArray())
        {
            if (rooms[key].Length <= Settings.HistoryLimit) continue;
            var next = rooms[key][^Settings.HistoryLimit..];
            files.Save(key, next);
            rooms[key] = next;
        }
    }
}
