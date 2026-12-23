using System.Threading.Channels;
using LinkTalk.Entity;
using LinkTalk.Model;
using LinkTalk.Service;

namespace LinkTalk.Business;

public sealed class ChatBLL
{
    readonly ChatService db;
    readonly AccountBLL accounts;
    readonly Dictionary<Channel<UpdateDto>, SessionEntity> clients = new();

    public ChatBLL(ChatService db, AccountBLL accounts)
    {
        this.db = db;
        this.accounts = accounts;
        accounts.Changed += () =>
        {
            foreach (var (channel, session) in clients.ToArray())
                if (!accounts.Valid(session) || !db.Sessions.Contains(session)) Close(channel);
            Publish(new("state"));
        };
    }

    public StateDto State(string token, bool admin = false)
    {
        lock (accounts.Gate)
        {
            var me = accounts.Require(token, admin).UserId;
            var online = clients.Values.Select(s => s.UserId).ToHashSet();
            UserDto Describe(UserEntity u) => new(u.Id, u.Account, u.Name, u.Admin, u.Enabled, online.Contains(u.Id),
                admin ? u.CreatedAt : null, admin ? u.UpdatedAt : null);
            var users = db.Users.Where(u => !u.Admin).Select(Describe).ToArray();
            if (admin) return new(me, users, [], db.Settings.HistoryLimit, db.Settings.NoteLimit, Describe(db.Users.Single(u => u.Id == me)));
            var chats = users.Select(u => u.Id).Prepend(0)
                .Select(id => new ChatDto(id, VisibleHistory(me, id).LastOrDefault())).ToArray();
            return new(me, users, chats, db.Settings.HistoryLimit, db.Settings.NoteLimit);
        }
    }

    // Old installations may have global messages from before the roles were separated.
    MessageEntity[] VisibleHistory(int me, int peer)
    {
        var history = db.History(me, peer);
        if (peer != 0) return history;
        var owner = db.Users.Single(u => u.Admin).Id;
        return history.Where(m => m.From != owner).ToArray();
    }

    void CheckPeer(int peer, bool sending)
    {
        if (peer == 0) return;
        var user = db.Users.FirstOrDefault(u => u.Id == peer);
        if (user == null || user.Admin) throw new RequestError("会话不存在");
        if (sending && !user.Enabled) throw new RequestError("对方账号不可用");
    }

    public MessageEntity[] History(string token, int peer)
    {
        lock (accounts.Gate)
        {
            var me = accounts.Require(token, false).UserId;
            CheckPeer(peer, false);
            return VisibleHistory(me, peer);
        }
    }

    public MessageEntity Send(string token, SendParam p)
    {
        var text = p.Text.Trim();
        if (text.Length is < 1 or > 2000) throw new RequestError("消息长度需为 1 至 2000 个字符");
        lock (accounts.Gate)
        {
            var me = accounts.Require(token, false).UserId;
            CheckPeer(p.To, true);
            // A lost response can be retried after the message was saved and published.
            if (p.RequestId is Guid requestId)
            {
                var sent = db.History(me, p.To).LastOrDefault(m => m.From == me && m.RequestId == requestId);
                if (sent != null)
                {
                    if (sent.Text != text) throw new RequestError("发送标识冲突", 409);
                    return sent;
                }
            }
            var msg = db.Append(me, p.To, text, p.RequestId);
            Publish(new("message", msg));
            return msg;
        }
    }

    public MemoryStream Export(string token, CancellationToken cancellation)
    {
        MessageEntity[][] rooms;
        Dictionary<int, (string Name, string Account)> people;
        lock (accounts.Gate)
        {
            accounts.Require(token, true);
            rooms = db.Snapshot();
            people = db.Users.ToDictionary(u => u.Id, u => (u.Name, u.Account));
        }
        // Include retained legacy conversations in the archive, independently of the dashboard.
        return ChatWorkbook.Create(rooms, people, cancellation);
    }

    public ReportDto Report(string token)
    {
        int owner;
        MessageEntity[][] snapshot;
        lock (accounts.Gate)
        {
            owner = accounts.Require(token, true).UserId;
            snapshot = db.Snapshot();
        }
        // The dashboard receives only aggregates. Build them outside the send lock.
        static DateOnly Day(MessageEntity m) => DateOnly.FromDateTime(m.SentAt.LocalDateTime);
        static (int, int) Room(MessageEntity m) => m.To == 0 ? (0, 0) : (Math.Min(m.From, m.To), Math.Max(m.From, m.To));
        var messages = snapshot.SelectMany(room => room)
            .Where(m => m.From != owner && m.To != owner).ToArray();
        var rows = messages.GroupBy(m => (Date: Day(m), Global: m.To == 0))
            .Select(g => new ReportRowDto(g.Key.Date, g.Key.Global, g.Count(),
                g.Select(m => m.From).Distinct().Count(),
                g.Select(Room).Distinct().Count(),
                g.Max(m => m.SentAt).ToLocalTime()))
            .OrderByDescending(r => r.LastSent).ToArray();
        return new(DateOnly.FromDateTime(DateTime.Today), messages.Select(m => m.From).Distinct().Count(),
            messages.Select(Room).Distinct().Count(), rows);
    }

    public void Settings(string token, SettingsParam p)
    {
        lock (accounts.Gate)
        {
            accounts.Require(token, true);
            if (p.HistoryLimit is < 1 or > 5000) throw new RequestError("保留条数必须在 1 至 5000 之间");
            if (p.NoteLimit is < 1 or > 5000) throw new RequestError("笔记上限必须在 1 至 5000 之间");
            db.ChangeLimits(new SettingsEntity(p.HistoryLimit, p.NoteLimit ?? db.Settings.NoteLimit));
            Publish(new("settings"));
        }
    }

    public Channel<UpdateDto> Connect(string token, bool admin, out int member)
    {
        lock (accounts.Gate)
        {
            var session = accounts.Require(token, admin);
            member = session.UserId;
            var channel = Channel.CreateBounded<UpdateDto>(128);
            clients.Add(channel, session);
            Publish(new("state"));
            return channel;
        }
    }

    void Close(Channel<UpdateDto> channel)
    {
        clients.Remove(channel);
        channel.Writer.TryComplete();
    }

    public void Disconnect(Channel<UpdateDto> channel)
    {
        lock (accounts.Gate)
            if (clients.ContainsKey(channel))
            {
                Close(channel);
                Publish(new("state"));
            }
    }

    public bool Active(Channel<UpdateDto> channel)
    {
        lock (accounts.Gate)
            return clients.TryGetValue(channel, out var session) && accounts.Valid(session);
    }

    public bool Removed(int member)
    {
        lock (accounts.Gate) return !db.Users.Any(u => u.Id == member);
    }

    void Publish(UpdateDto update)
    {
        var owner = db.Users.Single(u => u.Admin).Id;
        foreach (var (channel, session) in clients.ToArray())
        {
            var outgoing = update;
            if (update.Message is { } msg)
            {
                if (session.UserId == owner) outgoing = new("report");
                else if (msg.To != 0 && session.UserId != msg.From && session.UserId != msg.To) continue;
            }
            // Slow clients reconnect and recover from the on-disk history.
            if (!accounts.Valid(session) || !channel.Writer.TryWrite(outgoing)) Close(channel);
        }
    }
}
