using LinkTalk.Entity;

namespace LinkTalk.Service;

// Open and Remove run under the account lock. File writes only lock the individual notebook.
public sealed class NoteService(FileService files)
{
    static string PathFor(int owner) => Path.Combine("notes", $"{owner}.json");
    readonly Dictionary<int, Notebook> books = new();

    public sealed class Notebook(FileService store, int owner)
    {
        readonly string path = PathFor(owner);
        NoteEntity[]? notes;
        public bool Removed { get; private set; }

        public NoteEntity[] Read() => notes ??= store.Read<NoteEntity[]>(path, []);

        public void Write(NoteEntity[] next)
        {
            store.Save(path, next);
            notes = next;
        }

        internal void Retire()
        {
            lock (this)
            {
                Removed = true;
                notes = null;
            }
        }
    }

    public Notebook Open(int owner)
    {
        if (!books.TryGetValue(owner, out var book)) books[owner] = book = new Notebook(files, owner);
        return book;
    }

    public void Remove(int owner)
    {
        if (books.Remove(owner, out var book)) book.Retire();
        files.Delete(PathFor(owner));
    }
}
