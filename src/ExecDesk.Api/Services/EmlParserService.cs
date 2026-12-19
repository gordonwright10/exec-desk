using MimeKit;

namespace ExecDesk.Api.Services;

public record ParsedEmail(
    string SenderName,
    string SenderEmail,
    string To,
    string Subject,
    string Body,
    string? MessageId,
    DateTime ReceivedAtUtc,
    List<ParsedAttachment> Attachments);

public record ParsedAttachment(string FileName, string ContentType, byte[] Content);

public class EmlParserService
{
    public async Task<ParsedEmail> ParseAsync(Stream stream, CancellationToken ct = default)
    {
        var message = await MimeMessage.LoadAsync(stream, ct);
        var fromMailbox = message.From.Mailboxes.FirstOrDefault();

        var senderEmail = fromMailbox?.Address ?? "unknown@external.example";
        var senderName = string.IsNullOrWhiteSpace(fromMailbox?.Name)
            ? senderEmail
            : fromMailbox.Name;

        var to = string.Join(", ", message.To.Mailboxes.Select(m => m.Address));
        if (string.IsNullOrWhiteSpace(to))
            to = "correspondence-hub@northshire.gov.uk";

        var body = !string.IsNullOrWhiteSpace(message.TextBody)
            ? message.TextBody.Trim()
            : StripHtml(message.HtmlBody ?? string.Empty);

        var attachments = new List<ParsedAttachment>();
        foreach (var att in message.Attachments)
        {
            if (att is MimePart part && part.Content is not null)
            {
                await using var ms = new MemoryStream();
                await part.Content.DecodeToAsync(ms, ct);
                attachments.Add(new ParsedAttachment(
                    part.FileName ?? "attachment.bin",
                    part.ContentType?.MimeType ?? "application/octet-stream",
                    ms.ToArray()));
            }
        }

        var receivedUtc = message.Date != DateTimeOffset.MinValue
            ? message.Date.UtcDateTime
            : DateTime.UtcNow;

        return new ParsedEmail(
            senderName,
            senderEmail,
            to,
            string.IsNullOrWhiteSpace(message.Subject) ? "(No Subject)" : message.Subject.Trim(),
            body,
            string.IsNullOrWhiteSpace(message.MessageId) ? null : $"<{message.MessageId.Trim('<', '>')}>",
            receivedUtc,
            attachments);
    }

    private static string StripHtml(string html)
    {
        if (string.IsNullOrWhiteSpace(html)) return string.Empty;
        var text = System.Text.RegularExpressions.Regex.Replace(html, "<br\\s*/?>", "\n", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        text = System.Text.RegularExpressions.Regex.Replace(text, "</p>", "\n\n", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        text = System.Text.RegularExpressions.Regex.Replace(text, "<[^>]+>", string.Empty);
        return System.Net.WebUtility.HtmlDecode(text).Trim();
    }
}
