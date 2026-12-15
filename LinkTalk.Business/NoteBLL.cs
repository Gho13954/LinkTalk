using LinkTalk.Entity;
using LinkTalk.Model;
using LinkTalk.Service;

namespace LinkTalk.Business;

public sealed class NoteBLL(AccountBLL accounts, NoteService notes, ChatService chat)
{
    NoteEntity[] Access(string token, Func<NoteEntity[], int, NoteEntity[]>? change = null)
    {
        NoteService.Notebook book;
        int limit;
        lock (accounts.Gate)
        {
            book = notes.Open(accounts.Require(token, false).UserId);
            limit = chat.Settings.NoteLimit;
        }
        lock (book)
        {
            // A deletion between authentication and this lock must never recreate the file.
            if (book.Removed) throw new RequestError("账号已删除", 401);
            var entries = book.Read();
            if (change == null) return entries;
            var next = change(entries, limit);
            book.Write(next);
            return next;
        }
    }

    public NoteEntity[] List(string token) => Access(token);

    static NoteEntity Find(NoteEntity[] entries, Guid id, int version)
    {
        var note = entries.FirstOrDefault(n => n.Id == id) ?? throw new RequestError("笔记不存在", 404);
        if (note.Version != version) throw new RequestError("笔记已更新，请先导出当前内容再刷新", 409);
        return note;
    }

    public NoteEntity Save(string token, SaveNoteParam p)
    {
        var title = p.Title.Trim();
        if (title.Length > 100 || title.Any(char.IsControl)) throw new RequestError("标题最多 100 字");
        if (title.Length == 0 && string.IsNullOrWhiteSpace(p.Content)) throw new RequestError("请输入笔记内容");
        var updated = Access(token, (entries, limit) =>
        {
            var existing = p.Id is Guid id ? Find(entries, id, p.Version) : null;
            if (existing == null && entries.Length >= limit)
                throw new RequestError($"笔记已达上限（{limit} 篇）", 409);
            var now = DateTimeOffset.UtcNow;
            var saved = new NoteEntity(existing?.Id ?? Guid.NewGuid(), title, p.Content,
                existing?.CreatedAt ?? now, now, (existing?.Version ?? 0) + 1);
            return [saved, ..entries.Where(n => n.Id != saved.Id)];
        });
        return updated[0];
    }

    public void Delete(string token, DeleteNoteParam p)
    {
        Access(token, (entries, _) =>
        {
            Find(entries, p.Id, p.Version);
            return entries.Where(n => n.Id != p.Id).ToArray();
        });
    }
}
