# ExecDesk — Executive Correspondence Hub

A lightweight, public-sector executive correspondence hub designed for local authority **Chief Executives, Directors, PAs, and Heads of Service**—built with **ASP.NET Core (.NET 10) + EF Core + MailKit** and **React + TypeScript + Vanilla CSS**.

> **Live Interactive Demo (GitHub Pages):**  
> https://gordonwright10.github.io/exec-desk/

---

## Key Design Guarantees

- **Zero automatic mailbox reading:** Push-only intake—nothing enters ExecDesk unless a human deliberately forwards it to the intake drop-box or uploads an `.eml` file.
- **Zero Outlook add-ins:** Pure web application. No client-side Outlook add-ins, manifests, or M365 store approvals required.
- **Strict Officer-vs-PA privacy boundaries:** Row-level access control enforced across list, search, detail, mail-log, and send endpoints:
  - `Office / Delegated` — visible to the Officer and active delegated PA(s) (with date-limited leave cover support).
  - `Private (Officer Only)` — completely hidden from PAs (HTTP `403`).
  - `Restricted` — explicit named allow-list.
  - Sub-actions on `Private` items expose **only** the assignee's standalone instruction—never the parent email or other staff inputs.
  - Notification emails for `Private` items omit subjects and bodies.
- **Single source of truth for sent replies:** Replies are drafted, optionally submitted for Officer sign-off, approved, and **dispatched from inside ExecDesk**. Once sent, the exact payload, recipients, actor trail, and message ID are locked immutably.
- **IIS VM today → Azure tomorrow:** Database (`Sqlite` / `SqlServer`), mail dispatch (`Simulated` / `SmtpRelay` via MailKit / `MicrosoftGraph` adapter), and attachment storage (`IFileStorage`) sit behind clean C# interfaces switched via `appsettings.json`.

---

## Two Ways to Run the Demo

### 1. Instant Browser Demo (No Login or Install)
Open **https://gordonwright10.github.io/exec-desk/**.  
All data is fictional (*Northshire Council*) and persists in your browser's `localStorage`. Click **Reset** in the top bar at any time to restore the initial dataset.

### 2. Full Real C# (.NET 10) + React App (GitHub Codespaces or Local)
Click **Code → Codespaces → Create codespace on main**, then open two terminals:

```bash
# Terminal 1 — ASP.NET Core (.NET 10) API (SQLite + Simulated Mail Relay)
dotnet run --project src/ExecDesk.Api --urls http://localhost:5080

# Terminal 2 — React + TypeScript Frontend
npm --prefix src/execdesk-web run dev
```

Open `http://localhost:5173`. The top-bar badge switches from **Browser Demo Mode** to **Live .NET 10 API**.

To run the automated security & workflow tests:

```bash
dotnet test ExecDesk.sln
```

---

## 2-Minute Executive Demo Script

1. Start as **Jane Sterling — Chief Executive**. Note `ED-2026-0042` (*Whistleblowing Allegation*, **Private**) and `ED-2026-0048` (**Private** in Triage).
2. Switch **Acting as** in the top bar to **Claire Bennett — PA to Chief Executive**. Both `Private` cases vanish completely (and the real API returns HTTP `403` on direct URL access).
3. Switch to **Priya Nair — Head of Finance** and open `ED-2026-0042` under **My Tasks & Digests**. She sees **only** her standalone request for Eastfield Depot spend—never the whistleblowing parent email.
4. Open `ED-2026-0041` (*MP Enquiry: Pothole Repair Backlog*) as **Claire Bennett**. Notice `From` only allows `ceo.office@northshire.gov.uk` (never Jane's personal email). Click **Insert into Draft** on Sarah & Priya's collated inputs, then **Submit for Officer Sign-Off**.
5. Switch back to **Jane Sterling**, click **Approve & Send**, and watch the case lock into an **Immutable Sent Record** and mirror into **Sent & Notifications**.
6. Open `ED-2026-0043` (*MHCLG Finance Settlement*) to demo **For Information** read-and-digest tracking and gentle reminders.
7. Click **Upload .eml File**, download the sample `.eml`, and upload it straight back to see instant parsing into the Triage Queue.

---

## Repository Structure

```text
exec-desk/
├── ExecDesk.sln
├── .devcontainer/devcontainer.json      # 1-click GitHub Codespaces (.NET 10 + Node 22)
├── .github/workflows/
│   ├── ci.yml                           # .NET 10 xUnit tests + React/Pages builds
│   └── pages.yml                        # Auto-deploys static browser demo to GitHub Pages
├── src/
│   ├── ExecDesk.Api/                    # ASP.NET Core (.NET 10) Web API + IIS web.config
│   │   ├── Data/                        # ExecDeskDbContext (SQLite / SQL Server) + seeder
│   │   ├── Domain/                      # Entities & enums
│   │   ├── Dtos/                        # Request/response records
│   │   ├── Security/                    # Centralised CorrespondenceAuthService (row-level + Send-As)
│   │   ├── Services/                    # MailKit SMTP relay, Graph adapter, MimeKit .eml parser, storage
│   │   ├── appsettings.json             # Provider switches (Demo / VM IIS / Azure)
│   │   └── web.config                   # Windows IIS in-process hosting config
│   └── execdesk-web/                    # React + TypeScript + Vanilla CSS frontend
│       └── src/services/                # Dual-mode API client (HTTP API + localDemoEngine)
└── tests/
    └── ExecDesk.Tests/                  # xUnit integration & security tests
```

---

## Windows VM / IIS Deployment Checklist

1. Install the **.NET 10 ASP.NET Core Hosting Bundle** on the Windows Server VM.
2. Publish the API (and optionally copy `src/execdesk-web/dist` built with `npm run build` into `wwwroot/`):
   ```powershell
   npm --prefix src/execdesk-web run build
   dotnet publish src/ExecDesk.Api -c Release -o C:\inetpub\execdesk
   ```
3. Update `appsettings.Production.json`:
   - `"Auth": { "Mode": "EntraId" }` (wire Windows Auth or Microsoft Entra ID OIDC into `GetCurrentUserAsync`).
   - `"Database": { "Provider": "SqlServer", "SqlServerConnectionString": "..." }`.
   - `"Mail": { "Provider": "SmtpRelay", "Smtp": { "Host": "<vm-mail-relay>", "Port": 25 } }`.
   - `"Storage": { "Provider": "Local", "LocalPath": "D:\\ExecDeskUploads" }` (outside `wwwroot`).
4. Set IIS App Pool **Start Mode = AlwaysRunning** and **Idle Time-out = 0**.
5. Confirm with Exchange/InfoSec that the relay allows custom `From:` for executive shared mailboxes and passes SPF/DKIM/DMARC, with `MessageCopyForSentAsEnabled` configured as required.

---

## Future Azure & Microsoft Graph Migration

- **Compute:** Move `ExecDesk.Api` directly to **Azure App Service** (.NET 10).
- **Database:** Switch `Database:Provider` to `SqlServer` pointing at **Azure SQL Database**.
- **Attachments:** Implement `AzureBlobFileStorage : IFileStorage` (single DI swap).
- **Outbound Mail:** Switch `Mail:Provider` to `MicrosoftGraph` and request **only** these *delegated* Entra ID permissions (zero mailbox read access):
  - `User.Read`
  - `Mail.Send`
  - `Mail.Send.Shared`
