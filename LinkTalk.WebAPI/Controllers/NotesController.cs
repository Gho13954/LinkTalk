using LinkTalk.Business;
using LinkTalk.Entity;
using LinkTalk.Model;
using Microsoft.AspNetCore.Mvc;

namespace LinkTalk.WebAPI.Controllers;

public class NotesController(NoteBLL notes) : BaseController
{
    [HttpGet]
    public TData<NoteEntity[]> List() => new(notes.List(Token));

    [HttpPost, RequestSizeLimit(30_000_000)]
    public TData<NoteEntity> Save(SaveNoteParam p) => new(notes.Save(Token, p));

    [HttpPost]
    public TData<bool> Delete(DeleteNoteParam p)
    {
        notes.Delete(Token, p);
        return new(true);
    }
}
