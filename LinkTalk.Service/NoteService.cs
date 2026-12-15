using System.Collections.Concurrent;
using LinkTalk.Entity;

namespace LinkTalk.Service;

public sealed class NoteService(FileService files)
{
    // One immutable snapshot and one write lock per member, independent of chat delivery.
    sealed class Notebook(FileService store, int owner)
    {
        readonly string path = Path.Combine("notes", $"{owner}.json");
        NoteEntity[]? notes;

        public NoteEntity[] Read() => notes ??= store.Read<NoteEntity[]>(path, []);

        public void Write(NoteEntity[] next)
        {
            store.Save(path, next);
            notes = next;
        }
    }

    readonly ConcurrentDictionary<int, Notebook> books = new();
    Notebook Book(int owner) => books.GetOrAdd(owner, id => new Notebook(files, id));

    public NoteEntity[] List(int owner)
    {
        var book = Book(owner);
        lock (book) return book.Read();
    }

    public NoteEntity[] Update(int owner, Func<NoteEntity[], NoteEntity[]> change)
    {
        var book = Book(owner);
        lock (book)
        {
            var next = change(book.Read());
            book.Write(next);
            return next;
        }
    }
}
