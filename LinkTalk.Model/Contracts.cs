using LinkTalk.Entity;

namespace LinkTalk.Model;

public record TData<T>(T Data, int Tag = 1, string Message = "", int Total = 0);
public record LoginParam(string Account, string Password, bool Admin = false);
public record PasswordParam(string CurrentPassword, string NewPassword);
public record ResetPasswordParam(int Id, string NewPassword);
public record DeleteUsersParam(int[] Ids);
public record UserParam(string Account, string Name, string? Password, bool? Admin = null, int Id = 0);
public record SendParam(int To, string Text, Guid? RequestId = null);
public record SettingsParam(int HistoryLimit, int? NoteLimit = null);
public record UserDto(int Id, string Account, string Name, bool Admin, bool Enabled, bool Online,
    DateTimeOffset? CreatedAt, DateTimeOffset? UpdatedAt);
public record LoginDto(string Token, DateTimeOffset Expires);
public record ChatDto(int Peer, MessageEntity? Last);
public record StateDto(int Me, UserDto[] Users, ChatDto[] Chats, int HistoryLimit, int NoteLimit, UserDto? Profile = null);
public record UpdateDto(string Kind, MessageEntity? Message = null);
public record ReportRowDto(DateOnly Date, bool Global, int Messages, int Senders, int Conversations, DateTimeOffset LastSent);
public record ReportDto(DateOnly Today, int Senders, int Conversations, ReportRowDto[] Rows);
public record SaveNoteParam(string Title, string Content, Guid? Id = null, int Version = 0);
public record DeleteNoteParam(Guid Id, int Version);
