using ExecDesk.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExecDesk.Api.Data;

public class ExecDeskDbContext : DbContext
{
    public ExecDeskDbContext(DbContextOptions<ExecDeskDbContext> options) : base(options) { }

    public DbSet<UserProfile> Users => Set<UserProfile>();
    public DbSet<OfficeDelegation> Delegations => Set<OfficeDelegation>();
    public DbSet<CorrespondenceItem> CorrespondenceItems => Set<CorrespondenceItem>();
    public DbSet<InfoRecipient> InfoRecipients => Set<InfoRecipient>();
    public DbSet<SubAction> SubActions => Set<SubAction>();
    public DbSet<ReplyDraft> ReplyDrafts => Set<ReplyDraft>();
    public DbSet<SentRecord> SentRecords => Set<SentRecord>();
    public DbSet<AttachmentRecord> Attachments => Set<AttachmentRecord>();
    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();
    public DbSet<SimulatedMailMessage> SimulatedMailMessages => Set<SimulatedMailMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<UserProfile>().HasKey(x => x.Id);
        modelBuilder.Entity<UserProfile>().HasIndex(x => x.PersonalEmail).IsUnique();

        modelBuilder.Entity<OfficeDelegation>().HasKey(x => x.Id);
        modelBuilder.Entity<OfficeDelegation>().HasIndex(x => new { x.OfficerUserId, x.PaUserId });

        modelBuilder.Entity<CorrespondenceItem>(b =>
        {
            b.HasKey(x => x.Id);
            b.HasIndex(x => x.Reference).IsUnique();
            b.HasIndex(x => new { x.OwnerOfficerId, x.Status, x.Visibility });

            b.HasMany(x => x.InfoRecipients)
                .WithOne()
                .HasForeignKey(r => r.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);

            b.HasMany(x => x.SubActions)
                .WithOne()
                .HasForeignKey(s => s.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);

            b.HasOne(x => x.ReplyDraft)
                .WithOne()
                .HasForeignKey<ReplyDraft>(d => d.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);

            b.HasOne(x => x.SentRecord)
                .WithOne()
                .HasForeignKey<SentRecord>(s => s.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);

            b.HasMany(x => x.Attachments)
                .WithOne()
                .HasForeignKey(a => a.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);

            b.HasMany(x => x.AuditEntries)
                .WithOne()
                .HasForeignKey(a => a.CorrespondenceItemId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<SimulatedMailMessage>().HasKey(x => x.Id);
        modelBuilder.Entity<SimulatedMailMessage>().HasIndex(x => new { x.Folder, x.MailboxOwnerEmail });
    }
}
