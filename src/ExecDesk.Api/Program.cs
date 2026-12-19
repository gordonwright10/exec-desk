using System.Text.Json;
using System.Text.Json.Serialization;
using ExecDesk.Api.Data;
using ExecDesk.Api.Domain;
using ExecDesk.Api.Dtos;
using ExecDesk.Api.Security;
using ExecDesk.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// Database provider switch: Sqlite (demo / Codespaces) or SqlServer (Windows IIS / Azure SQL)
var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
builder.Services.AddDbContext<ExecDeskDbContext>(options =>
{
    if (string.Equals(dbProvider, "SqlServer", StringComparison.OrdinalIgnoreCase))
    {
        options.UseSqlServer(builder.Configuration["Database:SqlServerConnectionString"]);
    }
    else
    {
        options.UseSqlite(builder.Configuration["Database:SqliteConnectionString"] ?? "Data Source=execdesk-demo.db");
    }
});

// Outbound mail provider switch: Simulated (demo), SmtpRelay (VM Mail Relay via MailKit), or MicrosoftGraph (Azure/M365)
var mailProvider = builder.Configuration["Mail:Provider"] ?? "Simulated";
if (string.Equals(mailProvider, "SmtpRelay", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddScoped<IEmailDispatcher, SmtpRelayEmailDispatcher>();
}
else if (string.Equals(mailProvider, "MicrosoftGraph", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddScoped<IEmailDispatcher, GraphEmailDispatcher>();
}
else
{
    builder.Services.AddScoped<IEmailDispatcher, SimulatedMailDispatcher>();
}

builder.Services.AddSingleton<CorrespondenceAuthService>();
builder.Services.AddSingleton<IFileStorage, LocalFileStorage>();
builder.Services.AddSingleton<EmlParserService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("LocalDev", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ExecDeskDbContext>();
    await DemoDataSeeder.SeedAsync(db);
}

app.UseCors("LocalDev");
app.UseDefaultFiles();
app.UseStaticFiles();

// Helper: Resolve active user.
// Production IIS / Azure hook: replace X-Demo-User-Id lookup with Entra ID OIDC / Windows Auth claims.
static IResult Forbidden(string message = "Access denied by ExecDesk confidentiality policy.")
    => Results.Json(new { error = message }, statusCode: StatusCodes.Status403Forbidden);

static async Task<UserProfile?> GetCurrentUserAsync(HttpContext ctx, ExecDeskDbContext db)
{
    var userId = ctx.Request.Headers["X-Demo-User-Id"].FirstOrDefault();
    if (string.IsNullOrWhiteSpace(userId))
        userId = "jane-sterling";

    return await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
}

static async Task<CorrespondenceItem?> LoadCaseAsync(ExecDeskDbContext db, Guid id)
{
    return await db.CorrespondenceItems
        .Include(c => c.InfoRecipients)
        .Include(c => c.SubActions)
        .Include(c => c.ReplyDraft)
        .Include(c => c.SentRecord)
        .Include(c => c.Attachments)
        .Include(c => c.AuditEntries)
        .FirstOrDefaultAsync(c => c.Id == id);
}

static CorrespondenceSummaryDto ToSummaryDto(
    CorrespondenceItem item,
    UserProfile user,
    IReadOnlyDictionary<string, UserProfile> usersById,
    bool isRedacted)
{
    var ownerName = usersById.TryGetValue(item.OwnerOfficerId, out var owner) ? owner.FullName : item.OwnerOfficerId;
    var tags = string.IsNullOrWhiteSpace(item.TagsCsv)
        ? new List<string>()
        : item.TagsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    var myPendingInfo = item.InfoRecipients.Count(r => r.RecipientUserId == user.Id && !r.DigestedAtUtc.HasValue);
    var myPendingSubs = item.SubActions.Count(s => s.AssigneeUserId == user.Id && (s.Status == SubActionStatus.Pending || s.Status == SubActionStatus.ClarificationRequested));

    var subject = isRedacted && item.Visibility == VisibilityLevel.Private
        ? $"[Confidential Task Request — {item.Reference}]"
        : item.Subject;

    var senderName = isRedacted && item.Visibility == VisibilityLevel.Private
        ? "Redacted (Private Correspondence)"
        : item.OriginalSenderName;

    var senderEmail = isRedacted && item.Visibility == VisibilityLevel.Private
        ? string.Empty
        : item.OriginalSenderEmail;

    return new CorrespondenceSummaryDto(
        item.Id,
        item.Reference,
        subject,
        senderName,
        senderEmail,
        item.ReceivedAtUtc,
        item.OwnerOfficerId,
        ownerName,
        item.Type,
        item.Visibility,
        item.Status,
        item.ExternalDueDate,
        isRedacted && item.Visibility == VisibilityLevel.Private ? new List<string> { "Confidential Task" } : tags,
        isRedacted,
        isRedacted ? 0 : item.InfoRecipients.Count,
        isRedacted ? 0 : item.InfoRecipients.Count(r => r.DigestedAtUtc.HasValue),
        isRedacted ? item.SubActions.Count(s => s.AssigneeUserId == user.Id) : item.SubActions.Count,
        isRedacted ? item.SubActions.Count(s => s.AssigneeUserId == user.Id && s.Status is SubActionStatus.Submitted or SubActionStatus.Accepted) : item.SubActions.Count(s => s.Status is SubActionStatus.Submitted or SubActionStatus.Accepted),
        myPendingInfo + myPendingSubs,
        !isRedacted && item.SentRecord is not null);
}

static CorrespondenceDetailDto ToDetailDto(
    CorrespondenceItem item,
    UserProfile user,
    IReadOnlyDictionary<string, UserProfile> usersById,
    List<OfficeDelegation> delegations,
    CorrespondenceAuthService auth,
    bool isRedacted,
    DateTime utcNow)
{
    var owner = usersById.TryGetValue(item.OwnerOfficerId, out var o) ? o : new UserProfile { Id = item.OwnerOfficerId, FullName = item.OwnerOfficerId };
    var tags = string.IsNullOrWhiteSpace(item.TagsCsv)
        ? new List<string>()
        : item.TagsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    var recipients = isRedacted
        ? item.InfoRecipients.Where(r => r.RecipientUserId == user.Id)
        : item.InfoRecipients;

    var subActions = isRedacted
        ? item.SubActions.Where(s => s.AssigneeUserId == user.Id)
        : item.SubActions;

    var recipientDtos = recipients.Select(r =>
    {
        var u = usersById.TryGetValue(r.RecipientUserId, out var found) ? found : null;
        return new InfoRecipientDto(r.Id, r.RecipientUserId, u?.FullName ?? r.RecipientUserId, u?.JobTitle ?? "", r.DueDate, r.DigestedAtUtc, r.Note, r.LastRemindedAtUtc);
    }).ToList();

    var subActionDtos = subActions.Select(s =>
    {
        var u = usersById.TryGetValue(s.AssigneeUserId, out var found) ? found : null;
        return new SubActionDto(s.Id, s.AssigneeUserId, u?.FullName ?? s.AssigneeUserId, u?.JobTitle ?? "", s.Instruction, s.InternalDueDate, s.Status, s.ResponseText, s.ClarificationNote, s.SubmittedAtUtc, s.AcceptedAtUtc);
    }).ToList();

    ReplyDraftDto? draftDto = null;
    if (!isRedacted && item.ReplyDraft is not null)
    {
        var d = item.ReplyDraft;
        var draftedByName = usersById.TryGetValue(d.DraftedByUserId, out var du) ? du.FullName : d.DraftedByUserId;
        var approvedByName = !string.IsNullOrWhiteSpace(d.ApprovedByUserId) && usersById.TryGetValue(d.ApprovedByUserId, out var au) ? au.FullName : null;
        draftDto = new ReplyDraftDto(d.Id, d.FromEmail, d.ToEmail, d.CcEmail, d.Subject, d.Body, d.Status, d.DraftedByUserId, draftedByName, d.ApprovedByUserId, approvedByName, d.ApprovedAtUtc, d.UpdatedAtUtc);
    }

    SentRecordDto? sentDto = null;
    if (!isRedacted && item.SentRecord is not null)
    {
        var s = item.SentRecord;
        var draftedByName = usersById.TryGetValue(s.DraftedByUserId, out var du) ? du.FullName : s.DraftedByUserId;
        var approvedByName = !string.IsNullOrWhiteSpace(s.ApprovedByUserId) && usersById.TryGetValue(s.ApprovedByUserId, out var au) ? au.FullName : null;
        var sentByName = usersById.TryGetValue(s.SentByUserId, out var su) ? su.FullName : s.SentByUserId;
        sentDto = new SentRecordDto(s.Id, s.FromEmail, s.ToEmail, s.CcEmail, s.Subject, s.Body, s.InReplyToMessageId, s.DraftedByUserId, draftedByName, s.ApprovedByUserId, approvedByName, s.SentByUserId, sentByName, s.SentAtUtc, s.DispatchProvider, s.MessageId);
    }

    var isPrivateRedacted = isRedacted && item.Visibility == VisibilityLevel.Private;

    return new CorrespondenceDetailDto(
        item.Id,
        item.Reference,
        isPrivateRedacted ? $"[Confidential Task Request — {item.Reference}]" : item.Subject,
        isPrivateRedacted
            ? "This task originates from Private correspondence. The parent email content is hidden to preserve confidentiality. Please review and respond to your assigned instruction below."
            : item.Body,
        isPrivateRedacted ? "Redacted (Private Correspondence)" : item.OriginalSenderName,
        isPrivateRedacted ? string.Empty : item.OriginalSenderEmail,
        isPrivateRedacted ? string.Empty : item.OriginalTo,
        isPrivateRedacted ? null : item.OriginalMessageId,
        item.ReceivedAtUtc,
        isPrivateRedacted ? "Direct Task Assignment" : item.IngestedVia,
        item.OwnerOfficerId,
        owner.FullName,
        owner.SharedMailboxEmail,
        item.Type,
        item.Visibility,
        isRedacted ? new List<string>() : CorrespondenceAuthService.ParseRestrictedUserIds(item),
        item.Status,
        item.ExternalDueDate,
        isPrivateRedacted ? new List<string> { "Confidential Task" } : tags,
        isRedacted,
        auth.CanChangeVisibility(user, item),
        !isRedacted,
        user.Id == item.OwnerOfficerId,
        isRedacted ? new List<string>() : auth.GetAllowedFromAddresses(user, item, owner, delegations, utcNow),
        recipientDtos,
        subActionDtos,
        draftDto,
        sentDto,
        isPrivateRedacted ? new List<AttachmentDto>() : item.Attachments.Select(a => new AttachmentDto(a.Id, a.SubActionId, a.FileName, a.ContentType, a.SizeBytes, a.UploadedByUserId, a.UploadedAtUtc)).ToList(),
        isRedacted ? new List<AuditEntryDto>() : item.AuditEntries.OrderByDescending(a => a.OccurredAtUtc).Select(a => new AuditEntryDto(a.Id, a.ActorUserId, a.ActorName, a.Action, a.Detail, a.OccurredAtUtc)).ToList());
}

static async Task<string> NextReferenceAsync(ExecDeskDbContext db)
{
    var refs = await db.CorrespondenceItems.Select(c => c.Reference).ToListAsync();
    var maxNum = 48;
    foreach (var r in refs)
    {
        var parts = r.Split('-');
        if (parts.Length == 3 && int.TryParse(parts[2], out var n) && n > maxNum)
            maxNum = n;
    }
    return $"ED-2026-{(maxNum + 1):D4}";
}

static void AddAudit(ExecDeskDbContext db, CorrespondenceItem item, UserProfile actor, string action, string detail)
{
    var entry = new AuditEntry
    {
        CorrespondenceItemId = item.Id,
        ActorUserId = actor.Id,
        ActorName = actor.FullName,
        Action = action,
        Detail = detail,
        OccurredAtUtc = DateTime.UtcNow
    };
    db.AuditEntries.Add(entry);
    item.AuditEntries.Add(entry);
}

// ---------- Health & Info ----------
app.MapGet("/api/health", (IConfiguration config) => Results.Ok(new
{
    status = "ok",
    app = "ExecDesk",
    authMode = config["Auth:Mode"] ?? "Demo",
    databaseProvider = config["Database:Provider"] ?? "Sqlite",
    mailProvider = config["Mail:Provider"] ?? "Simulated"
}));

// ---------- Users & Delegations ----------
app.MapGet("/api/users", async (ExecDeskDbContext db) =>
{
    var users = await db.Users.AsNoTracking()
        .Select(u => new UserProfileDto(u.Id, u.FullName, u.JobTitle, u.Directorate, u.Role, u.PersonalEmail, u.SharedMailboxEmail, u.EmailSignature))
        .ToListAsync();
    return Results.Ok(users);
});

app.MapGet("/api/delegations", async (ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;

    var dtos = delegations.Select(d => new DelegationDto(
        d.Id,
        d.OfficerUserId,
        usersById.TryGetValue(d.OfficerUserId, out var o) ? o.FullName : d.OfficerUserId,
        d.PaUserId,
        usersById.TryGetValue(d.PaUserId, out var p) ? p.FullName : d.PaUserId,
        d.IsTemporaryCover,
        d.StartsOn,
        d.EndsOn,
        d.IsActive,
        d.IsActive && (!d.StartsOn.HasValue || d.StartsOn.Value.Date <= now.Date) && (!d.EndsOn.HasValue || d.EndsOn.Value.Date >= now.Date)
    )).ToList();

    return Results.Ok(dtos);
});

app.MapPost("/api/delegations", async (CreateDelegationRequest req, HttpContext ctx, ExecDeskDbContext db) =>
{
    var currentUser = await GetCurrentUserAsync(ctx, db);
    if (currentUser is null) return Results.Unauthorized();

    if (req.OfficerUserId != currentUser.Id && currentUser.Role != UserRole.ChiefExecutive)
        return Forbidden();

    var delegation = new OfficeDelegation
    {
        OfficerUserId = req.OfficerUserId,
        PaUserId = req.PaUserId,
        IsTemporaryCover = req.IsTemporaryCover,
        StartsOn = req.StartsOn,
        EndsOn = req.EndsOn,
        IsActive = true
    };
    db.Delegations.Add(delegation);
    await db.SaveChangesAsync();
    return Results.Created($"/api/delegations/{delegation.Id}", delegation);
});

app.MapDelete("/api/delegations/{id:guid}", async (Guid id, HttpContext ctx, ExecDeskDbContext db) =>
{
    var currentUser = await GetCurrentUserAsync(ctx, db);
    if (currentUser is null) return Results.Unauthorized();

    var delegation = await db.Delegations.FirstOrDefaultAsync(d => d.Id == id);
    if (delegation is null) return Results.NotFound();

    if (delegation.OfficerUserId != currentUser.Id && currentUser.Role != UserRole.ChiefExecutive)
        return Forbidden();

    db.Delegations.Remove(delegation);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// ---------- Correspondence List & Detail ----------
app.MapGet("/api/correspondence", async (
    string? search,
    string? status,
    string? type,
    string? visibility,
    string? scope,
    HttpContext ctx,
    ExecDeskDbContext db,
    CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var allItems = await db.CorrespondenceItems.AsNoTracking()
        .Include(c => c.InfoRecipients)
        .Include(c => c.SubActions)
        .Include(c => c.SentRecord)
        .OrderByDescending(c => c.ReceivedAtUtc)
        .ToListAsync();

    var now = DateTime.UtcNow;
    var results = new List<CorrespondenceSummaryDto>();

    foreach (var item in allItems)
    {
        var fullAccess = auth.CanViewFullCase(user, item, delegations, now);
        var participantAccess = !fullAccess && auth.CanViewAsTaskParticipant(user, item);

        if (!fullAccess && !participantAccess)
            continue;

        if (string.Equals(scope, "triage", StringComparison.OrdinalIgnoreCase) && (!fullAccess || item.Status != CaseStatus.Triage))
            continue;

        if (string.Equals(scope, "tasks", StringComparison.OrdinalIgnoreCase))
        {
            var hasTask = item.InfoRecipients.Any(r => r.RecipientUserId == user.Id) ||
                          item.SubActions.Any(s => s.AssigneeUserId == user.Id);
            if (!hasTask) continue;
        }

        if (string.Equals(scope, "mine", StringComparison.OrdinalIgnoreCase) && !fullAccess)
            continue;

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<CaseStatus>(status, true, out var st) && item.Status != st)
            continue;

        if (!string.IsNullOrWhiteSpace(type) && Enum.TryParse<CorrespondenceType>(type, true, out var tp) && item.Type != tp)
            continue;

        if (!string.IsNullOrWhiteSpace(visibility) && Enum.TryParse<VisibilityLevel>(visibility, true, out var vis))
        {
            if (item.Visibility != vis) continue;
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            var isPrivateRedacted = participantAccess && item.Visibility == VisibilityLevel.Private;
            var haystack = isPrivateRedacted
                ? $"{item.Reference} {string.Join(" ", item.SubActions.Where(s => s.AssigneeUserId == user.Id).Select(s => s.Instruction))}".ToLowerInvariant()
                : $"{item.Reference} {item.Subject} {item.Body} {item.OriginalSenderName} {item.OriginalSenderEmail} {item.TagsCsv} {string.Join(" ", item.SubActions.Select(s => s.ResponseText))}".ToLowerInvariant();

            if (!haystack.Contains(term))
                continue;
        }

        results.Add(ToSummaryDto(item, user, usersById, participantAccess));
    }

    return Results.Ok(results);
});

app.MapGet("/api/correspondence/{id:guid}", async (Guid id, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;

    var fullAccess = auth.CanViewFullCase(user, item, delegations, now);
    var participantAccess = !fullAccess && auth.CanViewAsTaskParticipant(user, item);

    if (!fullAccess && !participantAccess)
        return Forbidden();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, participantAccess, now));
});

// ---------- Ingestion (Push-Only: Forward or .eml Upload) ----------
app.MapPost("/api/correspondence/ingest/forward", async (SimulateForwardRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var users = await db.Users.AsNoTracking().ToListAsync();
    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var fromEmail = req.FromMailboxEmail.Trim().ToLowerInvariant();

    // Determine owning Officer from mailbox & fail-closed visibility default
    UserProfile? owner = users.FirstOrDefault(u =>
        string.Equals(u.PersonalEmail, fromEmail, StringComparison.OrdinalIgnoreCase) ||
        (!string.IsNullOrWhiteSpace(u.SharedMailboxEmail) && string.Equals(u.SharedMailboxEmail, fromEmail, StringComparison.OrdinalIgnoreCase)));

    if (owner is null && !string.IsNullOrWhiteSpace(req.OwnerOfficerId))
        owner = users.FirstOrDefault(u => u.Id == req.OwnerOfficerId);

    owner ??= user.Role == UserRole.PA
        ? users.FirstOrDefault(u => auth.IsActivePaFor(delegations, user.Id, u.Id, DateTime.UtcNow)) ?? user
        : user;

    var isPersonalMailbox = string.Equals(fromEmail, owner.PersonalEmail, StringComparison.OrdinalIgnoreCase);
    var defaultVisibility = isPersonalMailbox ? VisibilityLevel.Private : VisibilityLevel.Office;

    // Prevent PA from injecting into someone else's Private queue
    if (defaultVisibility == VisibilityLevel.Private && owner.Id != user.Id)
        defaultVisibility = VisibilityLevel.Office;

    var now = DateTime.UtcNow;
    var reference = await NextReferenceAsync(db);
    var item = new CorrespondenceItem
    {
        Reference = reference,
        Subject = req.Subject.Trim(),
        Body = req.Body.Trim(),
        OriginalSenderName = string.IsNullOrWhiteSpace(req.SenderName) ? req.SenderEmail : req.SenderName.Trim(),
        OriginalSenderEmail = req.SenderEmail.Trim(),
        OriginalTo = req.FromMailboxEmail.Trim(),
        OriginalMessageId = $"<fwd-{Guid.NewGuid():N}@external.example>",
        ReceivedAtUtc = now,
        IngestedVia = $"Forwarded from {req.FromMailboxEmail.Trim()}",
        OwnerOfficerId = owner.Id,
        Type = CorrespondenceType.ForAction,
        Visibility = defaultVisibility,
        Status = CaseStatus.Triage,
        TagsCsv = defaultVisibility == VisibilityLevel.Private ? "Confidential" : "Incoming",
        CreatedByUserId = user.Id,
        CreatedAtUtc = now
    };
    AddAudit(db, item, user, "Received in Triage",
        $"Forwarded from {req.FromMailboxEmail.Trim()} → auto-defaulted to {defaultVisibility}.");

    db.CorrespondenceItems.Add(item);
    await db.SaveChangesAsync();

    var usersById = users.ToDictionary(u => u.Id);
    return Results.Created($"/api/correspondence/{item.Id}", ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

app.MapPost("/api/correspondence/ingest/eml", async (HttpRequest request, HttpContext ctx, ExecDeskDbContext db, EmlParserService parser, IFileStorage storage, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    if (!request.HasFormContentType)
        return Results.BadRequest(new { error = "Expected multipart/form-data with an .eml file." });

    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
    if (file is null || file.Length == 0)
        return Results.BadRequest(new { error = "No .eml file uploaded." });

    await using var stream = file.OpenReadStream();
    var parsed = await parser.ParseAsync(stream);

    var users = await db.Users.AsNoTracking().ToListAsync();
    var delegations = await db.Delegations.AsNoTracking().ToListAsync();

    var owner = user.Role == UserRole.PA
        ? users.FirstOrDefault(u => auth.IsActivePaFor(delegations, user.Id, u.Id, DateTime.UtcNow)) ?? user
        : user;

    var requestedVis = form["visibility"].FirstOrDefault();
    var visibility = user.Role == UserRole.PA
        ? VisibilityLevel.Office
        : Enum.TryParse<VisibilityLevel>(requestedVis, true, out var v) ? v : VisibilityLevel.Private;

    var now = DateTime.UtcNow;
    var reference = await NextReferenceAsync(db);
    var item = new CorrespondenceItem
    {
        Reference = reference,
        Subject = parsed.Subject,
        Body = parsed.Body,
        OriginalSenderName = parsed.SenderName,
        OriginalSenderEmail = parsed.SenderEmail,
        OriginalTo = parsed.To,
        OriginalMessageId = parsed.MessageId,
        ReceivedAtUtc = parsed.ReceivedAtUtc,
        IngestedVia = $"Uploaded .eml ({file.FileName})",
        OwnerOfficerId = owner.Id,
        Type = CorrespondenceType.ForAction,
        Visibility = visibility,
        Status = CaseStatus.Triage,
        TagsCsv = visibility == VisibilityLevel.Private ? "EML Upload,Confidential" : "EML Upload",
        CreatedByUserId = user.Id,
        CreatedAtUtc = now
    };

    foreach (var att in parsed.Attachments)
    {
        await using var ms = new MemoryStream(att.Content);
        var key = await storage.SaveAsync(ms, att.FileName);
        item.Attachments.Add(new AttachmentRecord
        {
            CorrespondenceItemId = item.Id,
            FileName = att.FileName,
            ContentType = att.ContentType,
            SizeBytes = att.Content.Length,
            StorageKey = key,
            UploadedByUserId = user.Id,
            UploadedAtUtc = now
        });
    }

    AddAudit(db, item, user, "Uploaded .eml", $"Parsed {file.FileName} via MimeKit ({parsed.Attachments.Count} attachment(s)) as {visibility}.");

    db.CorrespondenceItems.Add(item);
    await db.SaveChangesAsync();

    var usersById = users.ToDictionary(u => u.Id);
    return Results.Created($"/api/correspondence/{item.Id}", ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

// ---------- Triage & Visibility ----------
app.MapPatch("/api/correspondence/{id:guid}/triage", async (Guid id, TriageRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    if (req.Visibility != item.Visibility && !auth.CanChangeVisibility(user, item))
        return Forbidden();

    item.Type = req.Type;
    if (auth.CanChangeVisibility(user, item))
    {
        item.Visibility = req.Visibility;
        item.RestrictedUserIdsJson = JsonSerializer.Serialize(req.RestrictedUserIds ?? new List<string>());
    }
    item.ExternalDueDate = req.ExternalDueDate;
    if (req.Tags is not null)
        item.TagsCsv = string.Join(",", req.Tags.Where(t => !string.IsNullOrWhiteSpace(t)).Select(t => t.Trim()));

    item.Status = CaseStatus.Open;
    AddAudit(db, item, user, "Triaged & Opened", $"Classified as {item.Type} ({item.Visibility}).");
    await db.SaveChangesAsync();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

app.MapPatch("/api/correspondence/{id:guid}/visibility", async (Guid id, ChangeVisibilityRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    if (!auth.CanChangeVisibility(user, item))
        return Forbidden();

    var previous = item.Visibility;
    item.Visibility = req.Visibility;
    item.RestrictedUserIdsJson = JsonSerializer.Serialize(req.RestrictedUserIds ?? new List<string>());
    AddAudit(db, item, user, "Visibility Changed", $"Changed from {previous} to {req.Visibility}.");
    await db.SaveChangesAsync();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, DateTime.UtcNow));
});

// ---------- For Information (Digest Tracking) ----------
app.MapPost("/api/correspondence/{id:guid}/recipients", async (Guid id, AddRecipientRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth, IEmailDispatcher mail) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var recipientUser = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == req.RecipientUserId);
    if (recipientUser is null) return Results.BadRequest(new { error = "Unknown recipient user." });

    if (!item.InfoRecipients.Any(r => r.RecipientUserId == req.RecipientUserId))
    {
        var infoRec = new InfoRecipient
        {
            CorrespondenceItemId = item.Id,
            RecipientUserId = req.RecipientUserId,
            DueDate = req.DueDate
        };
        db.InfoRecipients.Add(infoRec);
        item.InfoRecipients.Add(infoRec);

        var isPrivate = item.Visibility == VisibilityLevel.Private;
        await mail.SendNotificationAsync(new InternalNotificationMessage(
            item.Reference,
            recipientUser.PersonalEmail,
            isPrivate ? "ExecDesk: You have a confidential briefing awaiting confirmation" : $"ExecDesk: Briefing note awaiting your digest confirmation [{item.Reference}]",
            isPrivate
                ? $"A confidential item ({item.Reference}) has been shared with you. Please sign in to ExecDesk to review."
                : $"Please sign in to ExecDesk to read '{item.Subject}' and confirm you have digested it."));

        AddAudit(db, item, user, "Recipient Added", $"Shared with {recipientUser.FullName} for digest tracking.");
        await db.SaveChangesAsync();
    }

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

app.MapPost("/api/correspondence/{id:guid}/digest", async (Guid id, DigestAckRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var rec = item.InfoRecipients.FirstOrDefault(r => r.RecipientUserId == user.Id);
    if (rec is null) return Forbidden();

    rec.DigestedAtUtc = DateTime.UtcNow;
    rec.Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
    AddAudit(db, item, user, "Digest Confirmed", $"{user.FullName} confirmed read & understood.");
    await db.SaveChangesAsync();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    var isRedacted = !auth.CanViewFullCase(user, item, delegations, DateTime.UtcNow);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, isRedacted, DateTime.UtcNow));
});

app.MapPost("/api/correspondence/{id:guid}/recipients/{recipientId:guid}/remind", async (Guid id, Guid recipientId, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth, IEmailDispatcher mail) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var rec = item.InfoRecipients.FirstOrDefault(r => r.Id == recipientId);
    if (rec is null) return Results.NotFound();

    var target = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == rec.RecipientUserId);
    if (target is null) return Results.NotFound();

    rec.LastRemindedAtUtc = now;
    var isPrivate = item.Visibility == VisibilityLevel.Private;
    await mail.SendNotificationAsync(new InternalNotificationMessage(
        item.Reference,
        target.PersonalEmail,
        isPrivate ? "ExecDesk Reminder: Confidential item awaiting confirmation" : $"ExecDesk Reminder: Digest confirmation requested [{item.Reference}]",
        isPrivate
            ? $"Reminder: Please sign in to ExecDesk to review item {item.Reference}."
            : $"Reminder: Please sign in to ExecDesk to confirm you have read '{item.Subject}'."));

    AddAudit(db, item, user, "Reminder Sent", $"Chased {target.FullName} for digest confirmation.");
    await db.SaveChangesAsync();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

// ---------- For Action (Sub-Actions & Collation) ----------
app.MapPost("/api/correspondence/{id:guid}/subactions", async (Guid id, CreateSubActionRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth, IEmailDispatcher mail) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var assignee = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == req.AssigneeUserId);
    if (assignee is null) return Results.BadRequest(new { error = "Unknown assignee user." });

    var newSub = new SubAction
    {
        CorrespondenceItemId = item.Id,
        AssigneeUserId = assignee.Id,
        Instruction = req.Instruction.Trim(),
        InternalDueDate = req.InternalDueDate,
        Status = SubActionStatus.Pending
    };
    db.SubActions.Add(newSub);
    item.SubActions.Add(newSub);

    var isPrivate = item.Visibility == VisibilityLevel.Private;
    await mail.SendNotificationAsync(new InternalNotificationMessage(
        item.Reference,
        assignee.PersonalEmail,
        isPrivate ? "ExecDesk: You have a confidential action awaiting your input" : $"ExecDesk: Action requested [{item.Reference}]",
        isPrivate
            ? $"A confidential action ({item.Reference}) has been assigned to you. No subject or email content is included in this email. Please sign in to ExecDesk."
            : $"You have been assigned an action on '{item.Subject}'. Please sign in to ExecDesk to submit your contribution."));

    AddAudit(db, item, user, "Sub-Action Assigned", $"Commissioned input from {assignee.FullName}.");
    await db.SaveChangesAsync();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

app.MapPost("/api/correspondence/{id:guid}/subactions/{subId:guid}/respond", async (Guid id, Guid subId, SubActionRespondRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var sub = item.SubActions.FirstOrDefault(s => s.Id == subId);
    if (sub is null) return Results.NotFound();

    if (sub.AssigneeUserId != user.Id)
        return Forbidden();

    sub.ResponseText = req.ResponseText.Trim();
    sub.Status = SubActionStatus.Submitted;
    sub.SubmittedAtUtc = DateTime.UtcNow;
    sub.ClarificationNote = null;

    AddAudit(db, item, user, "Sub-Action Submitted", $"{user.FullName} submitted contribution.");
    await db.SaveChangesAsync();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    var isRedacted = !auth.CanViewFullCase(user, item, delegations, DateTime.UtcNow);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, isRedacted, DateTime.UtcNow));
});

app.MapPatch("/api/correspondence/{id:guid}/subactions/{subId:guid}/review", async (Guid id, Guid subId, SubActionReviewRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var sub = item.SubActions.FirstOrDefault(s => s.Id == subId);
    if (sub is null) return Results.NotFound();

    sub.Status = req.Decision;
    if (req.Decision == SubActionStatus.Accepted)
    {
        sub.AcceptedAtUtc = now;
        sub.ClarificationNote = null;
        AddAudit(db, item, user, "Sub-Action Accepted", "Contribution accepted into collation pack.");
    }
    else if (req.Decision == SubActionStatus.ClarificationRequested)
    {
        sub.ClarificationNote = req.ClarificationNote?.Trim();
        AddAudit(db, item, user, "Clarification Requested", $"Requested update: {sub.ClarificationNote}");
    }

    await db.SaveChangesAsync();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

// ---------- Reply Draft, Approval & Immutable Send ----------
app.MapPut("/api/correspondence/{id:guid}/draft", async (Guid id, SaveDraftRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    if (item.SentRecord is not null)
        return Results.Conflict(new { error = "This correspondence has already been sent and is permanently locked." });

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var owner = await db.Users.AsNoTracking().FirstAsync(u => u.Id == item.OwnerOfficerId);
    var draftFrom = req.FromEmail.Trim();
    if (!auth.CanSendFromAddress(user, item, owner, delegations, draftFrom, now))
    {
        return Forbidden();
    }

    if (item.ReplyDraft is null)
    {
        var draft = new ReplyDraft
        {
            CorrespondenceItemId = item.Id,
            DraftedByUserId = user.Id
        };
        db.ReplyDrafts.Add(draft);
        item.ReplyDraft = draft;
    }

    item.ReplyDraft.FromEmail = draftFrom;
    item.ReplyDraft.ToEmail = req.ToEmail.Trim();
    item.ReplyDraft.CcEmail = string.IsNullOrWhiteSpace(req.CcEmail) ? null : req.CcEmail.Trim();
    item.ReplyDraft.Subject = req.Subject.Trim();
    item.ReplyDraft.Body = req.Body;
    item.ReplyDraft.UpdatedAtUtc = now;

    if (req.Approve)
    {
        if (user.Id != item.OwnerOfficerId)
            return Forbidden();

        item.ReplyDraft.Status = DraftStatus.Approved;
        item.ReplyDraft.ApprovedByUserId = user.Id;
        item.ReplyDraft.ApprovedAtUtc = now;
        item.Status = CaseStatus.ApprovedToSend;
        AddAudit(db, item, user, "Draft Approved", $"Officer approved draft reply for sending from {draftFrom}.");
    }
    else if (req.SubmitForSignOff)
    {
        item.ReplyDraft.Status = DraftStatus.PendingSignOff;
        item.Status = CaseStatus.AwaitingSignOff;
        AddAudit(db, item, user, "Submitted for Sign-Off", $"{user.FullName} submitted draft reply for Officer approval.");
    }
    else
    {
        item.ReplyDraft.Status = DraftStatus.Editing;
        AddAudit(db, item, user, "Draft Saved", $"{user.FullName} updated reply draft.");
    }

    await db.SaveChangesAsync();
    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

app.MapPost("/api/correspondence/{id:guid}/send", async (Guid id, SendReplyRequest req, HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth, IEmailDispatcher mail) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var item = await LoadCaseAsync(db, id);
    if (item is null) return Results.NotFound();

    if (item.SentRecord is not null)
        return Results.Conflict(new { error = "This correspondence has already been sent and is permanently locked." });

    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var now = DateTime.UtcNow;
    if (!auth.CanViewFullCase(user, item, delegations, now))
        return Forbidden();

    var owner = await db.Users.AsNoTracking().FirstAsync(u => u.Id == item.OwnerOfficerId);
    var fromEmail = req.FromEmail.Trim();

    // Critical guardrail: PAs can NEVER send from Officer's personal email address.
    if (!auth.CanSendFromAddress(user, item, owner, delegations, fromEmail, now))
        return Forbidden();

    var dispatch = await mail.SendReplyAsync(new OutboundReplyMessage(
        item.Reference,
        fromEmail,
        fromEmail,
        fromEmail == owner.PersonalEmail ? owner.FullName : $"{owner.FullName}'s Office",
        req.ToEmail.Trim(),
        string.IsNullOrWhiteSpace(req.CcEmail) ? null : req.CcEmail.Trim(),
        req.Subject.Trim(),
        req.Body,
        item.OriginalMessageId));

    var sentRecord = new SentRecord
    {
        CorrespondenceItemId = item.Id,
        FromEmail = fromEmail,
        ToEmail = req.ToEmail.Trim(),
        CcEmail = string.IsNullOrWhiteSpace(req.CcEmail) ? null : req.CcEmail.Trim(),
        Subject = req.Subject.Trim(),
        Body = req.Body,
        InReplyToMessageId = item.OriginalMessageId,
        DraftedByUserId = item.ReplyDraft?.DraftedByUserId ?? user.Id,
        ApprovedByUserId = item.ReplyDraft?.ApprovedByUserId ?? (user.Id == owner.Id ? user.Id : null),
        SentByUserId = user.Id,
        SentAtUtc = dispatch.SentAtUtc,
        DispatchProvider = dispatch.ProviderName,
        MessageId = dispatch.MessageId
    };

    db.SentRecords.Add(sentRecord);
    item.SentRecord = sentRecord;
    if (item.ReplyDraft is not null)
        item.ReplyDraft.Status = DraftStatus.Sent;
    item.Status = CaseStatus.Closed;

    AddAudit(db, item, user, "Sent & Locked", $"Dispatched from {fromEmail} via {dispatch.ProviderName}. Record is now immutable.");
    await db.SaveChangesAsync();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    return Results.Ok(ToDetailDto(item, user, usersById, delegations, auth, false, now));
});

// ---------- Mail Log (Simulated Sent Items & Notifications) ----------
app.MapGet("/api/mail-log", async (HttpContext ctx, ExecDeskDbContext db, CorrespondenceAuthService auth) =>
{
    var user = await GetCurrentUserAsync(ctx, db);
    if (user is null) return Results.Unauthorized();

    var usersById = await db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
    var delegations = await db.Delegations.AsNoTracking().ToListAsync();
    var casesByRef = await db.CorrespondenceItems.AsNoTracking().ToDictionaryAsync(c => c.Reference);
    var messages = await db.SimulatedMailMessages.AsNoTracking()
        .OrderByDescending(m => m.SentAtUtc)
        .ToListAsync();

    var now = DateTime.UtcNow;
    var visible = messages
        .Where(m => auth.CanViewMailMessage(user, m, usersById, delegations, casesByRef, now))
        .Select(m => new SimulatedMailMessageDto(m.Id, m.Folder, m.MailboxOwnerEmail, m.FromEmail, m.ToEmail, m.Subject, m.Body, m.CaseReference, m.SentAtUtc))
        .ToList();

    return Results.Ok(visible);
});

// ---------- Reset Demo Data ----------
app.MapPost("/api/demo/reset", async (ExecDeskDbContext db, IConfiguration config) =>
{
    if (!string.Equals(config["Auth:Mode"], "Demo", StringComparison.OrdinalIgnoreCase))
        return Forbidden("Demo reset is only allowed when Auth:Mode is Demo.");

    await DemoDataSeeder.SeedAsync(db, forceReset: true);
    return Results.Ok(new { status = "reset" });
});

app.MapFallbackToFile("index.html");

app.Run();

public partial class Program { }
