using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using ExecDesk.Api.Data;
using ExecDesk.Api.Domain;
using ExecDesk.Api.Dtos;
using ExecDesk.Api.Security;
using ExecDesk.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace ExecDesk.Tests;

public class SecurityAndWorkflowTests : IClassFixture<ExecDeskWebFactory>
{
    private readonly ExecDeskWebFactory _factory;
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public SecurityAndWorkflowTests(ExecDeskWebFactory factory)
    {
        _factory = factory;
    }

    private HttpClient ClientFor(string userId)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Demo-User-Id", userId);
        return client;
    }

    [Fact]
    public async Task PaCannotListOrViewChiefExecutivePrivateCase()
    {
        var ceoClient = ClientFor("jane-sterling");
        var paClient = ClientFor("claire-bennett");

        var ceoCases = await ceoClient.GetFromJsonAsync<List<CorrespondenceSummaryDto>>("/api/correspondence", JsonOpts);
        Assert.NotNull(ceoCases);
        var privateCase = ceoCases!.FirstOrDefault(c => c.Reference == "ED-2026-0042");
        Assert.NotNull(privateCase);

        var paCases = await paClient.GetFromJsonAsync<List<CorrespondenceSummaryDto>>("/api/correspondence", JsonOpts);
        Assert.NotNull(paCases);
        Assert.DoesNotContain(paCases!, c => c.Reference == "ED-2026-0042");

        var paDirectResp = await paClient.GetAsync($"/api/correspondence/{privateCase!.Id}");
        Assert.Equal(HttpStatusCode.Forbidden, paDirectResp.StatusCode);
    }

    [Fact]
    public async Task SubordinateOnPrivateCaseReceivesOnlyRedactedTaskView()
    {
        var priyaClient = ClientFor("priya-nair");
        var priyaCases = await priyaClient.GetFromJsonAsync<List<CorrespondenceSummaryDto>>("/api/correspondence", JsonOpts);
        Assert.NotNull(priyaCases);

        var taskSummary = priyaCases!.FirstOrDefault(c => c.Reference == "ED-2026-0042");
        Assert.NotNull(taskSummary);
        Assert.True(taskSummary!.IsRedactedParticipantView);
        Assert.DoesNotContain("Whistleblowing", taskSummary.Subject, StringComparison.OrdinalIgnoreCase);

        var detail = await priyaClient.GetFromJsonAsync<CorrespondenceDetailDto>($"/api/correspondence/{taskSummary.Id}", JsonOpts);
        Assert.NotNull(detail);
        Assert.True(detail!.IsRedactedParticipantView);
        Assert.DoesNotContain("Eastfield Depot in October were split", detail.Body, StringComparison.OrdinalIgnoreCase);
        Assert.Single(detail.SubActions);
        Assert.Equal("priya-nair", detail.SubActions[0].AssigneeUserId);
    }

    [Fact]
    public async Task PaCannotSendFromOfficerPersonalEmailButCanSendFromSharedMailbox()
    {
        var paClient = ClientFor("claire-bennett");
        var c41Id = Guid.Parse("22222222-2222-2222-2222-222222220041");

        // Attempt spoofing CEO personal email -> MUST return 403 Forbidden
        var spoofResp = await paClient.PostAsJsonAsync($"/api/correspondence/{c41Id}/send", new SendReplyRequest(
            "jane.sterling@northshire.gov.uk",
            "eleanor.hughes.mp@parliament.example",
            null,
            "RE: Test",
            "Attempted personal send"));
        Assert.Equal(HttpStatusCode.Forbidden, spoofResp.StatusCode);

        // Sending from delegated shared mailbox -> MUST succeed and lock immutable SentRecord
        var validResp = await paClient.PostAsJsonAsync($"/api/correspondence/{c41Id}/send", new SendReplyRequest(
            "ceo.office@northshire.gov.uk",
            "eleanor.hughes.mp@parliament.example",
            null,
            "RE: MP Enquiry: Pothole Repair Backlog & A47 Junction Safety [ED-2026-0041]",
            "Formal collated reply from the Chief Executive's Office."));
        Assert.Equal(HttpStatusCode.OK, validResp.StatusCode);

        var sentDetail = await validResp.Content.ReadFromJsonAsync<CorrespondenceDetailDto>(JsonOpts);
        Assert.NotNull(sentDetail);
        Assert.Equal(CaseStatus.Closed, sentDetail!.Status);
        Assert.NotNull(sentDetail.SentRecord);
        Assert.Equal("ceo.office@northshire.gov.uk", sentDetail.SentRecord!.FromEmail);

        // Verify re-sending is blocked (409 Conflict)
        var resendResp = await paClient.PostAsJsonAsync($"/api/correspondence/{c41Id}/send", new SendReplyRequest(
            "ceo.office@northshire.gov.uk",
            "eleanor.hughes.mp@parliament.example",
            null,
            "RE: Duplicate",
            "Should not send twice."));
        Assert.Equal(HttpStatusCode.Conflict, resendResp.StatusCode);

        // Verify SentItems simulated mail log recorded the dispatch
        var mailLog = await paClient.GetFromJsonAsync<List<SimulatedMailMessageDto>>("/api/mail-log", JsonOpts);
        Assert.Contains(mailLog!, m => m.Folder == MailFolder.SentItems && m.CaseReference == "ED-2026-0041");
    }

    [Fact]
    public void TemporaryCoverPaRespectsDateWindow()
    {
        var auth = new CorrespondenceAuthService();
        var now = new DateTime(2026, 12, 19, 12, 0, 0, DateTimeKind.Utc);
        var officer = new UserProfile { Id = "ceo", Role = UserRole.ChiefExecutive, PersonalEmail = "ceo@c.gov.uk", SharedMailboxEmail = "office@c.gov.uk" };
        var coverPa = new UserProfile { Id = "temp-pa", Role = UserRole.PA, PersonalEmail = "temp@c.gov.uk" };
        var officeCase = new CorrespondenceItem { OwnerOfficerId = "ceo", Visibility = VisibilityLevel.Office };

        var activeCover = new[] { new OfficeDelegation { OfficerUserId = "ceo", PaUserId = "temp-pa", IsTemporaryCover = true, StartsOn = now.AddDays(-1), EndsOn = now.AddDays(2), IsActive = true } };
        var expiredCover = new[] { new OfficeDelegation { OfficerUserId = "ceo", PaUserId = "temp-pa", IsTemporaryCover = true, StartsOn = now.AddDays(-10), EndsOn = now.AddDays(-2), IsActive = true } };

        Assert.True(auth.CanViewFullCase(coverPa, officeCase, activeCover, now));
        Assert.False(auth.CanViewFullCase(coverPa, officeCase, expiredCover, now));
    }

    [Fact]
    public async Task EmlParserExtractsHeadersAndBody()
    {
        var eml = """
            From: Cllr Jane Doe <jane.doe@northshire.gov.uk>
            To: ceo.office@northshire.gov.uk
            Subject: Urgent Library Opening Hours Query
            Date: Sat, 19 Dec 2026 09:30:00 +0000
            Message-ID: <test-eml-123@northshire.gov.uk>
            MIME-Version: 1.0
            Content-Type: text/plain; charset="utf-8"

            Please could the Chief Executive confirm the Saturday opening hours for Oakham Library?
            """;

        var parser = new EmlParserService();
        await using var stream = new MemoryStream(Encoding.UTF8.GetBytes(eml));
        var parsed = await parser.ParseAsync(stream);

        Assert.Equal("Cllr Jane Doe", parsed.SenderName);
        Assert.Equal("jane.doe@northshire.gov.uk", parsed.SenderEmail);
        Assert.Equal("Urgent Library Opening Hours Query", parsed.Subject);
        Assert.Equal("<test-eml-123@northshire.gov.uk>", parsed.MessageId);
        Assert.Contains("Oakham Library", parsed.Body);
    }
}

public class ExecDeskWebFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"execdesk-test-{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<ExecDeskDbContext>));
            if (descriptor is not null)
                services.Remove(descriptor);

            services.AddDbContext<ExecDeskDbContext>(options =>
                options.UseSqlite($"Data Source={_dbPath}"));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (File.Exists(_dbPath))
        {
            try { File.Delete(_dbPath); } catch { }
        }
    }
}
