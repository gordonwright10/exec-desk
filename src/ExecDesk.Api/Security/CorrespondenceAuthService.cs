using System.Text.Json;
using ExecDesk.Api.Domain;

namespace ExecDesk.Api.Security;

public class CorrespondenceAuthService
{
    public bool IsActivePaFor(
        IEnumerable<OfficeDelegation> delegations,
        string userId,
        string officerId,
        DateTime utcNow)
    {
        return delegations.Any(d =>
            d.IsActive &&
            string.Equals(d.PaUserId, userId, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(d.OfficerUserId, officerId, StringComparison.OrdinalIgnoreCase) &&
            (!d.StartsOn.HasValue || d.StartsOn.Value.Date <= utcNow.Date) &&
            (!d.EndsOn.HasValue || d.EndsOn.Value.Date >= utcNow.Date));
    }

    public static List<string> ParseRestrictedUserIds(CorrespondenceItem item)
    {
        if (string.IsNullOrWhiteSpace(item.RestrictedUserIdsJson))
            return new List<string>();

        try
        {
            return JsonSerializer.Deserialize<List<string>>(item.RestrictedUserIdsJson) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    public bool CanViewFullCase(
        UserProfile user,
        CorrespondenceItem item,
        IEnumerable<OfficeDelegation> delegations,
        DateTime utcNow)
    {
        // The owning Officer can always see their own correspondence.
        if (string.Equals(item.OwnerOfficerId, user.Id, StringComparison.OrdinalIgnoreCase))
            return true;

        return item.Visibility switch
        {
            // Private items are strictly Officer-only — never visible to PAs (regular or covering).
            VisibilityLevel.Private => false,

            // Office / Delegated items are visible to the Officer and active delegated PA(s).
            VisibilityLevel.Office => IsActivePaFor(delegations, user.Id, item.OwnerOfficerId, utcNow),

            // Restricted items use an explicit allow-list.
            VisibilityLevel.Restricted => ParseRestrictedUserIds(item)
                .Any(id => string.Equals(id, user.Id, StringComparison.OrdinalIgnoreCase)),

            _ => false
        };
    }

    public bool CanViewAsTaskParticipant(UserProfile user, CorrespondenceItem item)
    {
        var isInfoRecipient = item.InfoRecipients.Any(r =>
            string.Equals(r.RecipientUserId, user.Id, StringComparison.OrdinalIgnoreCase));

        var hasSubAction = item.SubActions.Any(s =>
            string.Equals(s.AssigneeUserId, user.Id, StringComparison.OrdinalIgnoreCase));

        return isInfoRecipient || hasSubAction;
    }

    public bool CanChangeVisibility(UserProfile user, CorrespondenceItem item)
    {
        // Only the owning Officer can promote/demote sensitivity (e.g. Private <-> Office).
        return string.Equals(item.OwnerOfficerId, user.Id, StringComparison.OrdinalIgnoreCase);
    }

    public bool CanSendFromAddress(
        UserProfile user,
        CorrespondenceItem item,
        UserProfile ownerOfficer,
        IEnumerable<OfficeDelegation> delegations,
        string fromEmail,
        DateTime utcNow)
    {
        if (string.IsNullOrWhiteSpace(fromEmail))
            return false;

        var normalized = fromEmail.Trim().ToLowerInvariant();

        // Personal mailbox: strictly the owning Officer only (never a PA).
        if (string.Equals(normalized, ownerOfficer.PersonalEmail.ToLowerInvariant(), StringComparison.Ordinal))
        {
            return string.Equals(user.Id, ownerOfficer.Id, StringComparison.OrdinalIgnoreCase);
        }

        // Shared mailbox: owning Officer OR active delegated PA (only for non-Private cases).
        if (!string.IsNullOrWhiteSpace(ownerOfficer.SharedMailboxEmail) &&
            string.Equals(normalized, ownerOfficer.SharedMailboxEmail.ToLowerInvariant(), StringComparison.Ordinal))
        {
            if (string.Equals(user.Id, ownerOfficer.Id, StringComparison.OrdinalIgnoreCase))
                return true;

            return item.Visibility == VisibilityLevel.Office &&
                   IsActivePaFor(delegations, user.Id, ownerOfficer.Id, utcNow);
        }

        return false;
    }

    public List<string> GetAllowedFromAddresses(
        UserProfile user,
        CorrespondenceItem item,
        UserProfile ownerOfficer,
        IEnumerable<OfficeDelegation> delegations,
        DateTime utcNow)
    {
        var allowed = new List<string>();
        if (CanSendFromAddress(user, item, ownerOfficer, delegations, ownerOfficer.PersonalEmail, utcNow))
        {
            allowed.Add(ownerOfficer.PersonalEmail);
        }

        if (!string.IsNullOrWhiteSpace(ownerOfficer.SharedMailboxEmail) &&
            CanSendFromAddress(user, item, ownerOfficer, delegations, ownerOfficer.SharedMailboxEmail, utcNow))
        {
            allowed.Add(ownerOfficer.SharedMailboxEmail);
        }

        return allowed;
    }

    public bool CanViewMailMessage(
        UserProfile user,
        SimulatedMailMessage mail,
        IReadOnlyDictionary<string, UserProfile> usersById,
        IEnumerable<OfficeDelegation> delegations,
        IReadOnlyDictionary<string, CorrespondenceItem> casesByReference,
        DateTime utcNow)
    {
        var mailboxLower = mail.MailboxOwnerEmail.ToLowerInvariant();

        // Own personal notifications or sent items
        if (string.Equals(mailboxLower, user.PersonalEmail.ToLowerInvariant(), StringComparison.Ordinal))
            return true;

        // If associated with a case, enforce case visibility strictly so Private sent items never leak.
        if (!string.IsNullOrWhiteSpace(mail.CaseReference) &&
            casesByReference.TryGetValue(mail.CaseReference, out var item))
        {
            if (mail.Folder == MailFolder.SentItems)
            {
                return CanViewFullCase(user, item, delegations, utcNow);
            }

            if (mail.Folder == MailFolder.Notifications)
            {
                return string.Equals(mail.ToEmail, user.PersonalEmail, StringComparison.OrdinalIgnoreCase) ||
                       CanViewFullCase(user, item, delegations, utcNow);
            }
        }

        // Shared mailbox visibility for active PA
        var ownerOfficer = usersById.Values.FirstOrDefault(u =>
            !string.IsNullOrWhiteSpace(u.SharedMailboxEmail) &&
            string.Equals(u.SharedMailboxEmail, mail.MailboxOwnerEmail, StringComparison.OrdinalIgnoreCase));

        if (ownerOfficer is not null)
        {
            return string.Equals(ownerOfficer.Id, user.Id, StringComparison.OrdinalIgnoreCase) ||
                   IsActivePaFor(delegations, user.Id, ownerOfficer.Id, utcNow);
        }

        return false;
    }
}
