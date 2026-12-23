using System.Net;
using System.Threading.RateLimiting;
using LinkTalk.Business;
using LinkTalk.Model;
using LinkTalk.Service;
using LinkTalk.WebUI;

var root = AppContext.BaseDirectory;
var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ContentRootPath = root });
var config = builder.Configuration.GetSection("Server");
var address = IPAddress.Parse(config["Address"] ?? "0.0.0.0");
var port = config.GetValue("Port", 5288);
var certificate = config["Certificate"];
var directory = Path.GetFullPath(config["DataDirectory"] ?? "data", root);
builder.WebHost.ConfigureKestrel(server =>
{
    server.Limits.MaxRequestBodySize = 32768;
    server.Listen(address, port, listen =>
    {
        if (!string.IsNullOrWhiteSpace(certificate))
            listen.UseHttps(Path.GetFullPath(certificate, root), config["CertificatePassword"]);
    });
});
builder.Services.AddSingleton(_ => new FileService(directory));
builder.Services.AddSingleton<ChatService>();
builder.Services.AddSingleton<AccountBLL>();
builder.Services.AddSingleton<ChatBLL>();
builder.Services.AddSingleton<NoteService>();
builder.Services.AddSingleton<NoteBLL>();
builder.Services.AddControllers();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});
var app = builder.Build();
app.Services.GetRequiredService<ChatBLL>();
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers.CacheControl = "no-store";
    ctx.Response.Headers.ContentSecurityPolicy = "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'";
    ctx.Response.Headers.XContentTypeOptions = "nosniff";
    try { await next(); }
    catch (RequestError ex) when (!ctx.Response.HasStarted)
    {
        ctx.Response.StatusCode = ex.Status;
        await ctx.Response.WriteAsJsonAsync(new TData<object?>(null, 0, ex.Message));
    }
});
app.UseRateLimiter();
app.MapControllers();
void Asset(string url, string file, string mime)
{
    var bytes = WebAssets.Load(file);
    app.MapGet(url, () => Results.Bytes(bytes, mime));
}
var chatPage = WebAssets.Page(false);
var adminPage = WebAssets.Page(true);
app.MapGet("/", () => Results.Content(chatPage, "text/html; charset=utf-8"));
app.MapGet("/admin", () => Results.Content(adminPage, "text/html; charset=utf-8"));
Asset("/nacl.min.js", "nacl.min.js", "text/javascript; charset=utf-8");
Asset("/credentials.js", "credentials.js", "text/javascript; charset=utf-8");
Asset("/common.js", "common.js", "text/javascript; charset=utf-8");
Asset("/admin.js", "admin.js", "text/javascript; charset=utf-8");
Asset("/admin.css", "admin.css", "text/css; charset=utf-8");
Asset("/chat.css", "chat.css", "text/css; charset=utf-8");
Asset("/admin.svg", "admin.svg", "image/svg+xml");
Asset("/markdown-it.min.js", "markdown-it.min.js", "text/javascript; charset=utf-8");
Asset("/notes.js", "notes.js", "text/javascript; charset=utf-8");
Asset("/notes.css", "notes.css", "text/css; charset=utf-8");
Asset("/app.js", "app.js", "text/javascript; charset=utf-8");
Asset("/app.css", "app.css", "text/css; charset=utf-8");
Asset("/logo.svg", "logo.svg", "image/svg+xml");
app.Run();
