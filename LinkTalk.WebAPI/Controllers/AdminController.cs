using LinkTalk.Business;
using LinkTalk.Model;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LinkTalk.WebAPI.Controllers;

public class AdminController(AccountBLL accounts, ChatBLL chat) : BaseController
{
    [HttpPost, EnableRateLimiting("login")]
    public TData<bool> ChangePassword(PasswordParam p)
    {
        accounts.ChangePassword(Token, p, true);
        return new(true);
    }

    [HttpGet]
    public TData<StateDto> State() => new(chat.State(Token, true));

    [HttpGet]
    public Task Events(CancellationToken cancellation) => StreamEvents(chat, true, cancellation);

    [HttpPost]
    public TData<bool> ResetPassword(ResetPasswordParam p)
    {
        accounts.ResetPassword(Token, p);
        return new(true);
    }

    [HttpGet]
    public TData<ReportDto> Report() => new(chat.Report(Token));

    [HttpGet]
    public FileStreamResult Export(CancellationToken cancellation) =>
        File(chat.Export(Token, cancellation), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"LinkTalk-对话记录-{DateTime.Now:yyyyMMdd-HHmmss}.xlsx");

    [HttpPost]
    public TData<bool> SaveUser(UserParam p)
    {
        accounts.Save(Token, p);
        return new(true);
    }

    [HttpPost]
    public TData<bool> DeleteUsers(DeleteUsersParam p)
    {
        accounts.DeleteUsers(Token, p);
        return new(true);
    }

    [HttpPost]
    public TData<bool> Settings(SettingsParam p)
    {
        chat.Settings(Token, p);
        return new(true);
    }
}
