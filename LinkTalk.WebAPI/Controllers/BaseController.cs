using System.Text.Json;
using LinkTalk.Business;
using LinkTalk.Model;
using Microsoft.AspNetCore.Mvc;

namespace LinkTalk.WebAPI.Controllers;

[ApiController]
[Route("api/[controller]/[action]")]
public abstract class BaseController : ControllerBase
{
    protected string Token => Request.Headers.Authorization.ToString() is var h && h.StartsWith("Bearer ") ? h[7..] : "";

    protected async Task StreamEvents(ChatBLL chat, bool admin, CancellationToken cancellation)
    {
        var lifetime = HttpContext.RequestServices.GetRequiredService<IHostApplicationLifetime>();
        var channel = chat.Connect(Token, admin, out var member);
        try
        {
            Response.ContentType = "application/x-ndjson";
            Response.Headers["X-Accel-Buffering"] = "no";
            using var stop = CancellationTokenSource.CreateLinkedTokenSource(cancellation, lifetime.ApplicationStopping);
            while (!stop.IsCancellationRequested && chat.Active(channel))
            {
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stop.Token);
                timeout.CancelAfter(TimeSpan.FromSeconds(15));
                UpdateDto update;
                try
                {
                    if (!await channel.Reader.WaitToReadAsync(timeout.Token)) break;
                    if (!channel.Reader.TryRead(out update!)) continue;
                }
                catch (OperationCanceledException)
                {
                    if (stop.IsCancellationRequested) break;
                    update = new("ping");
                }
                if (!chat.Active(channel)) break;
                await Response.WriteAsync(JsonSerializer.Serialize(update, JsonSerializerOptions.Web) + "\n", cancellation);
                await Response.Body.FlushAsync(cancellation);
            }
            if (!stop.IsCancellationRequested && chat.Removed(member))
                await Response.WriteAsync("{\"kind\":\"removed\"}\n", cancellation);
        }
        finally { chat.Disconnect(channel); }
    }
}
