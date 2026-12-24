# Dashboard structure

Next.js App Router, React, Tailwind, RTK Query. This page tells where things are after the redesign.

## Folders
| Path | What is in it |
|---|---|
| `src/app/(dashboard)/…/page.tsx` | One folder per address. Pages are thin: they check access and render a `*-content.tsx` component |
| `src/app/globals.css` | Theme colours for light and dark, table and card styles |
| `src/components/shell/` | Side menu (`nav-config.tsx` holds the menu and the rule for each role) and account menu |
| `src/components/va/` | Page building parts: `page-frame` (title row), `toolbar` (search, filter, download, main action), `dialog` (dialogs and form fields), `pieces` (tables, badges, tabs, day chips, panels), `pickers` (station, show, period) |
| `src/components/shared/` | Parts from before that are still used: paging, avatars, crop, notices, figures cards |
| `src/components/<area>/` | Parts of one area: `users`, `stations`, `shows`, `messages`, `calls`, `support`, `campaigns`, `challenges`, `billing`, `settings`, `station-api`, `features/dashboard` |
| `src/components/modals/` | Dialogs opened from more than one page |
| `src/features/<area>/*Api.ts` | All server calls |
| `src/utils/` | `table-format.ts` (dates, money, files), `fetch-all.ts` (loads every page of a list for a download) |

## Rules for a page
1. Title and breadcrumb come from the shell. Tools go in `PageTools`.
2. Lists: table directly on the page, `S/N` first, actions last, filters in a dialog. Every filter must reach the server.
3. A download has the same rows as the filtered list.
4. "Unavailable" when a figure could not be loaded. 0 only when it is really 0.
5. Colours only from the theme (`bg-card`, `text-muted-foreground`, …), so dark mode works.
6. No sideways page scroll at 390, 768, 1024 and 1440.

## Pages by role
| Page | Super | Partner | Station | Media | Presenter | Care |
|---|---|---|---|---|---|---|
| Home | yes | yes | yes (channels have their own) | own page | My Show | own page |
| Listener Statement | yes | yes | yes | | yes | |
| Mobile Money, Disbursements | yes | yes | | | | |
| Manage Billing | yes | | | | | |
| Campaigns | yes | yes | yes | polls | | |
| Messages | list | list | inbox | inbox | inbox | |
| Approval queue | | | TV | TV | | |
| Templates, Station API | | | yes | | | |
| Calls | | | | yes | | |
| CRM | yes | yes | yes | | | |
| Top fans | yes | yes | yes | yes | | |
| Support tickets | | | | | | yes |
| Users, Shows | yes | yes | yes | shows, read only | | |
| Radio, TV, channel lists | yes | yes | | | | |
| Reports | yes | yes | yes | | | |
| Settings | yes | yes | yes | yes | yes | yes |

## Listener phone numbers
The server masks them; the dashboard never rebuilds a number. Conversations are addressed by `threadId`, never by the number.
