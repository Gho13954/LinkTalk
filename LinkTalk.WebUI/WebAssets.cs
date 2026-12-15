using System.Text;
using System.Security.Cryptography;

namespace LinkTalk.WebUI;

public static class WebAssets
{
    public static string Page(bool admin)
    {
        var asset = admin ? "admin.svg" : "logo.svg";
        var version = Convert.ToHexString(SHA256.HashData(Load(asset)))[..12];
        return Encoding.UTF8.GetString(Load("layout.html"))
        .Replace("{{title}}", admin ? "LinkTalk · 管理后台" : "LinkTalk")
        .Replace("{{css}}", admin ? "<link rel=\"stylesheet\" href=\"/admin.css\">" :
            """<link rel="stylesheet" href="/chat.css"><link rel="stylesheet" href="/notes.css">""")
        .Replace("{{remember}}", admin ? "" : """<label id="rememberLabel"><input id="remember" type="checkbox">记住密码</label>""")
        .Replace("{{autocomplete}}", admin ? "off" : "on")
        .Replace("{{accountHint}}", admin ? "off" : "username")
        .Replace("{{passwordHint}}", admin ? "off" : "current-password")
        .Replace("{{script}}", admin ? "admin" : "app")
        .Replace("{{body}}", Encoding.UTF8.GetString(Load(admin ? "admin.html" : "index.html")))
        .Replace("{{brand}}", $"/{asset}?v={version}");
    }

    public static byte[] Load(string file)
    {
        using var stream = typeof(WebAssets).Assembly.GetManifestResourceStream($"LinkTalk.WebUI.wwwroot.{file}")
            ?? throw new FileNotFoundException(file);
        using var output = new MemoryStream();
        stream.CopyTo(output);
        return output.ToArray();
    }
}
