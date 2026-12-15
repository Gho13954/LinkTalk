using LinkTalk.Entity;

namespace LinkTalk.Service;

// Calls are serialized by the business layer. Arrays are replaced, never mutated after publication.
public sealed class ChatService
{
    readonly FileService files;
    readonly Dictionary<string, MessageEntity[]> rooms = new();
    long lastId;
    public SettingsEntity Settings { get; private set; }
    public UserEntity[] Users { get; private set; }
    public SessionEntity[] Sessions { get; private set; }

    public ChatService(FileService files)
    {
        this.files = files;
        Users = files.Read<UserEntity[]>("users.json", []);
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
        TrimRooms();
    }

    public void SaveUsers(UserEntity[] users)
    {
        files.Save("users.json", users);
        Users = users;
    }

    public void SaveSessions(SessionEntity[] sessions)
    {
        files.Save("sessions.json", sessions);
        Sessions = sessions;
    }

    static string Key(int me, int peer) => Path.Combine("rooms",
        peer == 0 ? "global.json" : $"{Math.Min(me, peer)}-{Math.Max(me, peer)}.json");

    public MessageEntity[] History(int me, int peer) => rooms.GetValueOrDefault(Key(me, peer)) ?? [];
    public MessageEntity[][] Snapshot() => rooms.Values.ToArray();

    public MessageEntity Append(int from, int to, string text)
    {
        var now = DateTimeOffset.UtcNow;
        lastId = Math.Max(lastId + 1, now.ToUnixTimeMilliseconds());
        var msg = new MessageEntity(lastId, from, to, text, now);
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
