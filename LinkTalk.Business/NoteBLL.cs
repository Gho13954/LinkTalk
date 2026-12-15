using LinkTalk.Entity;
using LinkTalk.Model;
using LinkTalk.Service;

namespace LinkTalk.Business;

public sealed class NoteBLL(AccountBLL accounts, NoteService notes, ChatService chat)
{
    int Owner(string token)
    {
        lock (accounts.Gate) return accounts.Require(token, false).UserId;
    }

    public NoteEntity[] List(string token) => notes.List(Owner(token));

    static NoteEntity Find(NoteEntity[] entries, Guid id, int version)
    {
        var note = entries.FirstOrDefault(n => n.Id == id) ?? throw new RequestError("笔记不存在", 404);
        if (note.Version != version) throw new RequestError("笔记已更新，请先导出当前内容再刷新", 409);
        return note;
    }

    public NoteEntity Save(string token, SaveNoteParam p)
    {
        var owner = Owner(token);
        var title = p.Title.Trim();
        if (title.Length > 100 || title.Any(char.IsControl)) throw new RequestError("标题最多 100 字");
        if (title.Length == 0 && string.IsNullOrWhiteSpace(p.Content)) throw new RequestError("请输入笔记内容");
        var updated = notes.Update(owner, entries =>
        {
            var existing = p.Id is Guid id ? Find(entries, id, p.Version) : null;
            if (existing == null)
            {
                int limit;
                lock (accounts.Gate) limit = chat.Settings.NoteLimit;
                if (entries.Length >= limit) throw new RequestError($"笔记已达上限（{limit} 篇）", 409);
            }
            var now = DateTimeOffset.UtcNow;
            var saved = new NoteEntity(existing?.Id ?? Guid.NewGuid(), title, p.Content,
                existing?.CreatedAt ?? now, now, (existing?.Version ?? 0) + 1);
            return [saved, ..entries.Where(n => n.Id != saved.Id)];
        });
        return updated[0];
    }

    public void Delete(string token, DeleteNoteParam p)
    {
        notes.Update(Owner(token), entries =>
        {
            Find(entries, p.Id, p.Version);
            return entries.Where(n => n.Id != p.Id).ToArray();
        });
    }
}
