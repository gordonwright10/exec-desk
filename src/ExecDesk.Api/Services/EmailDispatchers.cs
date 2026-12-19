using ExecDesk.Api.Data;
using ExecDesk.Api.Domain;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace ExecDesk.Api.Services;

public record OutboundReplyMessage(
    string CaseReference,
    string MailboxOwnerEmail,
    string FromEmail,
    string FromDisplayName,
    string ToEmail,
    string? CcEmail,
    string Subject,
    string Body,
    string? InReplyToMessageId);

public record InternalNotificationMessage(
    string CaseReference,
    string ToEmail,
    string Subject,
    string Body);

public record DispatchResult(string ProviderName, string MessageId, DateTime SentAtUtc);

public interface IEmailDispatcher
{
    string ProviderName { get; }
    Task<DispatchResult> SendReplyAsync(OutboundReplyMessage message, CancellationToken ct = default);
    Task SendNotificationAsync(InternalNotificationMessage message, CancellationToken ct = default);
}

public class SimulatedMailDispatcher : IEmailDispatcher
{
    private readonly ExecDeskDbContext _db;

    public SimulatedMailDispatcher(ExecDeskDbContext db)
    {
        _db = db;
    }

    public string ProviderName => "SimulatedMailRelay";

    public async Task<DispatchResult> SendReplyAsync(OutboundReplyMessage message, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var messageId = $"<{Guid.NewGuid():N}@execdesk.northshire.gov.uk>";

        _db.SimulatedMailMessages.Add(new SimulatedMailMessage
        {
            Folder = MailFolder.SentItems,
            MailboxOwnerEmail = message.FromEmail,
            FromEmail = message.FromEmail,
            ToEmail = message.ToEmail,
            Subject = message.Subject,
            Body = message.Body,
            CaseReference = message.CaseReference,
            SentAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        return new DispatchResult(ProviderName, messageId, now);
    }

    public async Task SendNotificationAsync(InternalNotificationMessage message, CancellationToken ct = default)
    {
        _db.SimulatedMailMessages.Add(new SimulatedMailMessage
        {
            Folder = MailFolder.Notifications,
            MailboxOwnerEmail = message.ToEmail,
            FromEmail = "noreply-execdesk@northshire.gov.uk",
            ToEmail = message.ToEmail,
            Subject = message.Subject,
            Body = message.Body,
            CaseReference = message.CaseReference,
            SentAtUtc = DateTime.UtcNow
        });

        await _db.SaveChangesAsync(ct);
    }
}

/// <summary>
/// Production adapter for an internal Windows VM SMTP mail relay (MailKit).
/// Switch via appsettings.json: "Mail:Provider": "SmtpRelay".
/// </summary>
public class SmtpRelayEmailDispatcher : IEmailDispatcher
{
    private readonly IConfiguration _config;
    private readonly ILogger<SmtpRelayEmailDispatcher> _logger;

    public SmtpRelayEmailDispatcher(IConfiguration config, ILogger<SmtpRelayEmailDispatcher> logger)
    {
        _config = config;
        _logger = logger;
    }

    public string ProviderName => "SmtpRelay";

    public async Task<DispatchResult> SendReplyAsync(OutboundReplyMessage message, CancellationToken ct = default)
    {
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(message.FromDisplayName, message.FromEmail));
        foreach (var addr in SplitEmails(message.ToEmail))
            mime.To.Add(MailboxAddress.Parse(addr));
        foreach (var addr in SplitEmails(message.CcEmail))
            mime.Cc.Add(MailboxAddress.Parse(addr));

        mime.Subject = message.Subject;
        mime.MessageId = $"{Guid.NewGuid():N}@northshire.gov.uk";
        if (!string.IsNullOrWhiteSpace(message.InReplyToMessageId))
        {
            var refId = message.InReplyToMessageId.Trim('<', '>');
            mime.InReplyTo = refId;
            mime.References.Add(refId);
        }

        mime.Body = new TextPart("plain") { Text = message.Body };

        await SendViaSmtpAsync(mime, ct);
        return new DispatchResult(ProviderName, $"<{mime.MessageId}>", DateTime.UtcNow);
    }

    public async Task SendNotificationAsync(InternalNotificationMessage message, CancellationToken ct = default)
    {
        var from = _config["Mail:NotificationFrom"] ?? "noreply-execdesk@northshire.gov.uk";
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress("ExecDesk", from));
        mime.To.Add(MailboxAddress.Parse(message.ToEmail));
        mime.Subject = message.Subject;
        mime.Body = new TextPart("plain") { Text = message.Body };

        await SendViaSmtpAsync(mime, ct);
    }

    private async Task SendViaSmtpAsync(MimeMessage mime, CancellationToken ct)
    {
        var host = _config["Mail:Smtp:Host"] ?? throw new InvalidOperationException("Mail:Smtp:Host is not configured.");
        var port = _config.GetValue("Mail:Smtp:Port", 25);
        var useStartTls = _config.GetValue("Mail:Smtp:UseStartTls", false);
        var username = _config["Mail:Smtp:Username"];
        var password = _config["Mail:Smtp:Password"];

        using var client = new SmtpClient();
        var secureOption = useStartTls ? SecureSocketOptions.StartTls : SecureSocketOptions.Auto;
        await client.ConnectAsync(host, port, secureOption, ct);

        if (!string.IsNullOrWhiteSpace(username))
            await client.AuthenticateAsync(username, password ?? string.Empty, ct);

        await client.SendAsync(mime, ct);
        await client.DisconnectAsync(true, ct);
        _logger.LogInformation("Dispatched mail {MessageId} via SMTP relay {Host}:{Port}", mime.MessageId, host, port);
    }

    private static IEnumerable<string> SplitEmails(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) yield break;
        foreach (var part in value.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            yield return part;
    }
}

/// <summary>
/// Azure / M365 migration adapter using delegated Microsoft Graph permissions ONLY:
/// User.Read, Mail.Send, Mail.Send.Shared (zero Mail.Read permissions).
/// </summary>
public class GraphEmailDispatcher : IEmailDispatcher
{
    public string ProviderName => "MicrosoftGraph";

    public Task<DispatchResult> SendReplyAsync(OutboundReplyMessage message, CancellationToken ct = default)
    {
        throw new NotSupportedException(
            "Microsoft Graph dispatcher is a migration adapter. Configure Entra ID credentials and add Microsoft.Graph SDK to enable delegated Mail.Send / Mail.Send.Shared with SaveToSentItems=true.");
    }

    public Task SendNotificationAsync(InternalNotificationMessage message, CancellationToken ct = default)
    {
        throw new NotSupportedException(
            "Microsoft Graph dispatcher requires Entra ID configuration (TenantId, ClientId, and delegated Mail.Send permission).");
    }
}
