using LinkTalk.Business;
using LinkTalk.Model;
using LinkTalk.Entity;
using Microsoft.AspNetCore.Mvc;

namespace LinkTalk.WebAPI.Controllers;

public class ChatController(ChatBLL chat) : BaseController
{
    [HttpGet]
    public TData<StateDto> State() => new(chat.State(Token));

    [HttpGet]
    public TData<MessageEntity[]> History(int peer = 0) => new(chat.History(Token, peer));

    [HttpPost]
    public TData<MessageEntity> Send(SendParam p) => new(chat.Send(Token, p));

    [HttpGet]
    public Task Events(CancellationToken cancellation) => StreamEvents(chat, false, cancellation);
}
