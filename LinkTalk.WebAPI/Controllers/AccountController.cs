using System.Net;
using LinkTalk.Business;
using LinkTalk.Model;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LinkTalk.WebAPI.Controllers;

public class AccountController(AccountBLL accounts) : BaseController
{
    bool Local => HttpContext.Connection.RemoteIpAddress is { } ip && IPAddress.IsLoopback(ip);

    [HttpGet]
    public TData<object> SetupStatus() => new(new { required = accounts.NeedsSetup, local = Local });

    [HttpPost, EnableRateLimiting("login")]
    public TData<bool> Setup(LoginParam p)
    {
        if (!Local) throw new RequestError("请从服务器本机初始化", 403);
        accounts.Save("", new UserParam(p.Account, "管理员", p.Password), true);
        return new(true);
    }

    [HttpPost, EnableRateLimiting("login")]
    public TData<LoginDto> Login(LoginParam p) => new(accounts.Login(p));

    [HttpPost, EnableRateLimiting("login")]
    public TData<bool> ChangePassword(PasswordParam p)
    {
        accounts.ChangePassword(Token, p, false);
        return new(true);
    }

    [HttpPost]
    public TData<bool> Logout()
    {
        accounts.Logout(Token);
        return new(true);
    }
}
