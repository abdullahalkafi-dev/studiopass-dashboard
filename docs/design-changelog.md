# Dashboard redesign: change log

Purpose: bring the staff dashboard to the client's new design without losing any existing page, figure, action or role rule, and build the technical items the client answered on 2026-12-24.
Every entry says what changed, which files, why, and how to undo it. Backend parts are described in the backend repo, `docs/changelog.md`. The app has its own log, `design-va1-changelog.md`.

## Decisions (2026-12-24)
| # | Decision | Why |
|---|---|---|
| W1 | Build now only what has a clear answer. Everything else is listed under "Later" | Owner: no feature without a clear flow |
| W2 | Anything our pages have and the design does not show stays, in the new style | Client: "Keep all dashboard cards, their existing metrics, calculations and actions" |
| W3 | Existing roles and permissions stay. Changes in rules are listed under "Rules that changed" for sign-off | Client asks to see changes in permissions, charges and calculations |
| W4 | The period on the home page starts at "All time", not "Today" | The figures people see on opening the page stay the same |
| W5 | Station API and the Approval Queue only change their look | Client: keep both working as they are |

## Changes

### 1. New look and shared parts (02:37 and 19:04) [33e38d6, e933fa8, c7f84a7]
- **What:** colours, fonts, side menu, top bar, sign-in page, and one set of parts used by every page: title row with tools, filter dialog, tables, badges, day chips, dialogs, paging. Light and dark. The menu is grouped as in the design (Campaigns, Messages, Finance, Station Management) and each role sees only its own items.
- Dialogs keep the keyboard inside, close with Escape and give the focus back. On phones the actions column scrolls with the table; from tablet size it stays in view.
- Unknown addresses show our own "not found" page, also in dark. A failed bell count no longer raises an error message.
- **Files:** `src/app/globals.css`, `src/components/va/*`, `src/components/shell/*`, `src/components/shared/*`, `src/components/auth/*`, `src/app/login`, `error.tsx`, `not-found.tsx`
- **Undo:** revert the commits (all later pages use these parts, so revert those first).

### 2. Listener Statement (02:37) [a81b051]
- **What:** new table, filter dialog with real stations and shows, details dialog on the ticket number. The download has the same rows as the list.
- **Files:** `listener-statement-content.tsx`, `statement-detail-content.tsx`

### 3. Users, stations and shows (19:04) [f5178b1]
- **What:** one **Users** page for the five staff groups: search by name, username, phone or email; filters for role, station, status, country and partner. One **Create user** button shows only the roles the signed-in person may create, then the existing form of that role. "Create station and admin" keeps the existing process that makes both together.
- The five old pages still work at their old addresses.
- Station, channel and show lists and forms in the new style. The Users table shows email and phone in one column so everything fits.
- **Files:** `src/components/users/*`, `stations/*`, `shows/*`, `src/app/(dashboard)/users/*`, `station-management/*`
- **Why:** client answer 1.

### 4. Messages, approval queue, templates, calls (19:04) [4d81267]
- **What:** new inbox and lists. Replies go by conversation id, so two listeners whose masked numbers look the same can never be mixed up. A reply to a status shows the status above it. New TV messages appear in the queue without a reload.
- Fixed: the Station and Country filters on All Messages did nothing. The download now follows all filters. The list shows listener names.
- **Files:** `src/components/messages/*`, `messages-content.tsx`, `approval-queue-content.tsx`, `message-templates-content.tsx`, `calls-content.tsx`, `calls/*`

### 5. CRM, top fans, support (19:04) [829a074]
- **What:** CRM download works (the button did nothing before). Interaction history shows real records (it was sample data). Top fans has search and download.
- **Support:** customer care sees a masked number. On their own open ticket they can press "Show full number", write a reason, and the number shows until the ticket is closed on screen. Name, reason and time are recorded.
- **Files:** `crm-content.tsx`, `listener-profile-content.tsx`, `interaction-history-content.tsx`, `top-fans-content.tsx`, `fan-detail-content.tsx`, `support/*`
- **Why:** client answer 2.

### 6. Campaigns (19:04) [9b3770f]
- **What:** status posts, status performance, polls, votes and challenges in the new style, with start and end dates. Status details show how many listeners reported a status and why; the super admin also sees their notes.
- **Files:** `src/components/campaigns/*`, `challenges/*`, `status-*.tsx`, `polls-*.tsx`, `src/app/(dashboard)/channels/*`
- **Why:** client answers 7 and 8.

### 7. Money pages (19:04) [271606b]
- **What:** Mobile Money lists the payment records and shows the network the provider confirmed. Without a confirmation it shows the network of the number, marked "unconfirmed". If the two disagree, the payment is marked for review. Disbursements, Manage Billing and Reports in the new style; a missing figure says "Unavailable".
- **Files:** `mobile-money-content.tsx`, `billing/*`, `disbursements/page.tsx`, `reports-content.tsx`
- **Why:** client answer 3.

### 8. Settings and Station API (19:04) [8e8db80]
- **What:** tabs for account, password and security, notifications and system settings. Station API with the same functions in the new layout.
- **Files:** `settings-content.tsx`, `settings/*`, `station-api-content.tsx`, `station-api/*`

### 9. Home pages (19:04) [4a1d0a6]
- **What:** hourly chart with collections on the left axis and incoming messages on the right, credit usage as a dashed line; daily lists with real dates and totals; cash flow; call operations. Own home pages for channel, media station, customer care and presenter.
- Fixed on the channel home: listeners were counted from staff accounts, "Active challenges" was always 1, the "Votes" chart showed messages. Fixed on the media home: a failed figure showed 0.
- **Files:** `dashboard-content.tsx`, `features/dashboard/*`, `channel-admin-dashboard.tsx`, `media-station-dashboard.tsx`, `customer-care-dashboard.tsx`, `presenter-my-show-content.tsx`
- **Why:** client answer 4.

### 10. Tables on laptops (19:20) [056b97d]
- The pinned actions column covered part of the status in Users at 1440 px and in most tables at 1366 px. Columns are tighter there, so every column shows. At 1280 px the widest tables still scroll sideways inside their box.

## Rules that changed (for sign-off)
| Rule | Before | Now |
|---|---|---|
| Listener numbers | Partner and station admins saw full numbers | Everyone except the super admin sees +2567*****091, also in details and downloads |
| Customer care | Full number on every ticket | Masked; full number only on their own open ticket, with a recorded reason |
| Incoming messages in the charts | All messages | Each message that used a credit, once. Rejected TV messages count. Staff replies, failed sends and repeats do not |
| Collections and cash flow | Included credits given by an admin | Only successful payments, on the day the credit was added |
| Day, week, month | Server time | East Africa Time |
| Mobile money network | From the number only | Confirmed by the provider first |
| Shows and staff | A partner admin could change shows of another partner; staff could be moved to a station of another partner | Refused |
| Top fans for a partner | The whole platform | Its own stations |
| Listener by link | Any partner or station admin could open any listener | Only listeners of their own country or station |

## Later: needs more details
| Item | Why it waits |
|---|---|
| Creators and creator profiles | No clear flow yet: who creates them, how they differ from channels, how existing accounts move |
| KaTip | Depends on creators and presenters' links; needs a test link and a check that the page opens inside the app |
| Cloudflare Turnstile | Needs keys; planned for the meeting |
| Google sign-in, code by WhatsApp | Need provider accounts and keys |
| Commissions, withdrawals, Finance role, My finance, API settings, Cash Flow Statement | Shown in the preview, no rules given |
| TV pairing, control room, overlay | Client asked to wait for his instructions |
| Second admin for an existing station | Client asked to see it separately first |
| All campaigns, Friday MVP, Share station, Share show | In the preview only, not explained |
| Money refunds in net cash flow | No refund record exists yet, so nothing can be deducted. The page says so |

## Known, not changed
- Station API "Show key" returns a code that does not work as a key: only a fingerprint of the key is stored. It was like this before. Options: keep keys encrypted so they can be shown, or remove the button.
