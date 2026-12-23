namespace LinkTalk.Entity;

public record UserEntity(int Id, string Account, string Name, string PasswordHash, bool Admin, bool Enabled, int Version,
    DateTimeOffset? CreatedAt = null, DateTimeOffset? UpdatedAt = null);
public record SessionEntity(string Hash, int UserId, int Version, DateTimeOffset Expires);
public record MessageEntity(long Id, int From, int To, string Text, DateTimeOffset SentAt, Guid? RequestId = null);
public record SettingsEntity(int HistoryLimit = 200, int NoteLimit = 10);
public record NoteEntity(Guid Id, string Title, string Content, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, int Version);
