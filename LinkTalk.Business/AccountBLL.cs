using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using LinkTalk.Entity;
using LinkTalk.Model;
using LinkTalk.Service;

namespace LinkTalk.Business;

public sealed class RequestError(string message, int status = 400) : Exception(message)
{
    public int Status => status;
}

public sealed class AccountBLL(ChatService db)
{
    internal readonly object Gate = new();
    internal event Action? Changed;
    readonly Dictionary<int, string> displaced = new();

    static string Digest(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    static byte[] Derive(string password, byte[] salt) =>
        Rfc2898DeriveBytes.Pbkdf2(password, salt, 600000, HashAlgorithmName.SHA256, 32);

    static string HashPassword(string password)
    {
        if (password.Length is < 6 or > 128 || string.IsNullOrWhiteSpace(password))
            throw new RequestError("密码长度为 6 至 128 位");
        var salt = RandomNumberGenerator.GetBytes(16);
        return Convert.ToBase64String([..salt, ..Derive(password, salt)]);
    }

    static bool Verify(string password, UserEntity? user)
    {
        var bytes = user == null ? new byte[48] : Convert.FromBase64String(user.PasswordHash);
        return CryptographicOperations.FixedTimeEquals(Derive(password, bytes[..16]), bytes[16..]) && user != null;
    }

    public bool NeedsSetup { get { lock (Gate) return db.Users.Length == 0; } }

    // Call under Gate so token validation and the requested mutation form a single operation.
    internal SessionEntity Require(string token, bool? admin = null)
    {
        db.FinishDeletion();
        var digest = Digest(token);
        var session = db.Sessions.FirstOrDefault(s => s.Hash == digest);
        if (session != null && Valid(session))
        {
            if (admin.HasValue && db.Users.First(u => u.Id == session.UserId).Admin != admin)
                throw new RequestError("无权访问此页面", 403);
            return session;
        }
        throw new RequestError(displaced.ContainsValue(digest)
            ? "账号已在其他位置登录，当前登录已退出。"
            : "登录已失效，请重新登录。", 401);
    }

    internal bool Valid(SessionEntity s) => s.Expires > DateTimeOffset.UtcNow &&
        db.Users.Any(u => u.Id == s.UserId && u.Enabled && u.Version == s.Version);

    public LoginDto Login(LoginParam p)
    {
        if (p.Password.Length > 128) throw new RequestError("账号或密码错误");
        UserEntity? user;
        lock (Gate) user = db.Users.FirstOrDefault(u => u.Account.Equals(p.Account.Trim(), StringComparison.OrdinalIgnoreCase));
        var ok = Verify(p.Password, user);
        lock (Gate)
        {
            db.FinishDeletion();
            if (!ok || user == null || user.Admin != p.Admin || !user.Enabled || !db.Users.Contains(user))
                throw new RequestError("账号或密码错误");
            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            var session = new SessionEntity(Digest(token), user.Id, user.Version, DateTimeOffset.UtcNow.AddDays(1));
            var previous = db.Sessions.FirstOrDefault(s => s.UserId == user.Id && Valid(s));
            db.SaveSessions([..db.Sessions.Where(s => s.UserId != user.Id && Valid(s)), session]);
            if (previous != null)
            {
                displaced[user.Id] = previous.Hash;
                Changed?.Invoke();
            }
            return new(token, session.Expires);
        }
    }

    public void ChangePassword(string token, PasswordParam p, bool admin)
    {
        UserEntity current;
        lock (Gate)
        {
            var id = Require(token, admin).UserId;
            current = db.Users.Single(u => u.Id == id);
        }
        if (p.CurrentPassword.Length > 128 || !Verify(p.CurrentPassword, current))
            throw new RequestError("当前密码错误");
        if (p.NewPassword == p.CurrentPassword) throw new RequestError("新密码不能与当前密码相同");
        var hash = HashPassword(p.NewPassword);
        lock (Gate)
        {
            Require(token, admin);
            ReplacePassword(current, hash);
        }
    }

    public void ResetPassword(string token, ResetPasswordParam p)
    {
        lock (Gate) Require(token, true);
        var hash = HashPassword(p.NewPassword);
        lock (Gate)
        {
            Require(token, true);
            var member = db.Users.SingleOrDefault(u => u.Id == p.Id && !u.Admin)
                ?? throw new RequestError("请选择普通成员");
            ReplacePassword(member, hash);
        }
    }

    public void DeleteUsers(string token, DeleteUsersParam p)
    {
        lock (Gate)
        {
            Require(token, true);
            var ids = p.Ids.ToHashSet();
            if (ids.Count == 0 || db.Users.Count(u => !u.Admin && ids.Contains(u.Id)) != ids.Count)
                throw new RequestError("请选择有效的普通成员");
            try
            {
                db.DeleteUsers(ids);
                foreach (var id in ids) displaced.Remove(id);
            }
            finally { Changed?.Invoke(); }
        }
    }

    void ReplacePassword(UserEntity user, string hash)
    {
        var updated = user with { PasswordHash = hash, Version = user.Version + 1, UpdatedAt = DateTimeOffset.UtcNow };
        db.SaveUsers(db.Users.Select(u => u.Id == user.Id ? updated : u).ToArray());
        Changed?.Invoke();
    }

    public void Logout(string token)
    {
        lock (Gate)
        {
            var current = Require(token);
            db.SaveSessions(db.Sessions.Where(s => s != current && Valid(s)).ToArray());
            Changed?.Invoke();
        }
    }

    public void Save(string token, UserParam p, bool setup = false)
    {
        void Authorize()
        {
            if (setup)
            {
                if (!NeedsSetup || p.Id != 0) throw new RequestError("初始化已完成", 409);
            }
            else Require(token, true);
        }
        lock (Gate) Authorize();
        var account = p.Account.Trim();
        var name = setup ? "管理员" : p.Name.Trim();
        if (!Regex.IsMatch(account, @"^[a-zA-Z0-9_.-]{2,32}$")) throw new RequestError("账号需为 2 至 32 位字母、数字、点、横线或下划线");
        if (name.Length is < 1 or > 24 || name.Any(char.IsControl)) throw new RequestError("姓名需为 1 至 24 个字符");
        if (p.Id != 0 && !string.IsNullOrEmpty(p.Password)) throw new RequestError("请单独重置密码");
        var hash = string.IsNullOrEmpty(p.Password) ? null : HashPassword(p.Password);
        lock (Gate)
        {
            Authorize();
            var old = db.Users.FirstOrDefault(u => u.Id == p.Id);
            if (p.Id != 0 && old == null) throw new RequestError("用户不存在");
            if (db.Users.Any(u => u.Id != p.Id && u.Account.Equals(account, StringComparison.OrdinalIgnoreCase)))
                throw new RequestError("账号已存在");
            if (old == null && hash == null) throw new RequestError("请输入初始密码");
            if (!setup && (old?.Admin == true || p.Admin == true))
                throw new RequestError("管理员账号不可编辑，请使用修改密码");
            var invalidate = old != null && old.Account != account;
            var now = DateTimeOffset.UtcNow;
            var user = new UserEntity(old?.Id ?? db.NextUserId, account, name, hash ?? old!.PasswordHash,
                setup, old?.Enabled ?? true, (old?.Version ?? 0) + (invalidate ? 1 : 0),
                old == null ? now : old.CreatedAt, now);
            var users = db.Users.Where(u => u.Id != p.Id).Append(user).OrderBy(u => u.Id).ToArray();
            if (users.Count(u => u.Admin) != 1) throw new RequestError("只能保留一个管理员");
            db.SaveUsers(users);
            Changed?.Invoke();
        }
    }
}
