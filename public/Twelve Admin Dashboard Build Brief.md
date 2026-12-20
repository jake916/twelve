# Twelve Admin Dashboard: Build Brief

Build brief for Antigravity. This covers the internal admin area of Twelve: everything the Twelve team can see and do to run the product, support users and keep it safe. It extends the main Twelve build brief and uses the same stack: Next.js, TypeScript, Drizzle ORM, Neon Postgres with row level security, and Neon Managed Better Auth.

## 1. Purpose and principles

The admin dashboard exists to run Twelve, not to read people’s plans.

1. **Usage, not content.** Admins see counts, dates, statuses and events. Admins never see goal titles, plan items, savings amounts, contribution amounts, income, notes or check-in text. Twelve holds personal money plans, and “we cannot see your goals or amounts” is a promise the product keeps.
2. **Every admin action is logged.** Who did it, to whom, when, and why.
3. **Least privilege.** Support staff get only what they need. Destructive actions need the super admin role.
4. **Separate from the app.** Admin lives under its own route (`/admin`), with its own layout, its own role checks on the server and in the database, and is never reachable by a normal user.
5. **Reversible where possible.** Suspend before delete, revoke before remove, soft delete with a recovery window.

## 2. Admin roles and permissions

Roles are stored in an `admin_roles` table, separate from the space roles in the main app.

| Capability | Super admin | Admin | Support | Viewer |
| --- | --- | --- | --- | --- |
| See overview and reports | Yes | Yes | Yes | Yes |
| View user and group list | Yes | Yes | Yes | Yes |
| Create and revoke invite codes | Yes | Yes | No | No |
| Suspend or reactivate a user | Yes | Yes | Yes | No |
| Resend invites, trigger password reset | Yes | Yes | Yes | No |
| Suspend or close a group | Yes | Yes | No | No |
| Delete a user or group permanently | Yes | No | No | No |
| Change sign up settings and feature flags | Yes | Yes | No | No |
| Send announcements | Yes | Yes | No | No |
| Manage admin accounts and roles | Yes | No | No | No |
| Read the admin audit log | Yes | Yes | No | No |
| Export data | Yes | Yes | No | No |

Rules:

- The first super admin is created by a one time setup step, not through the interface.
- A super admin cannot remove their own role if they are the last one.
- Admin sign in requires two factor authentication.
- Admin sessions expire after a short idle time (suggested 30 minutes).

## 3. Modules

### 3.1 Overview

One screen to answer “is Twelve healthy and growing?”

- Total users, new users today, this week and this month
- Active users: daily, weekly and monthly, with the active ratio
- Total groups, new groups this week, average members per group
- Invite code sign ups versus open sign ups (when open sign up is on)
- Waitlist count (if the waitlist is on)
- Growth chart: new users per week for the last 12 weeks
- Retention view: of users who joined in week N, how many were active in weeks N+1, N+2, N+4
- Feature usage counts: goals created, goals completed, money goals created, contributions logged, check-ins completed
- Alerts strip: failed sign in spikes, invite abuse flags, errors in the last 24 hours

All figures are aggregate counts. No individual content appears here.

### 3.2 Users

A searchable, filterable, sortable table.

**Columns:** name, email, status, joined date, last active, sign up method (invite code, group invite, open), number of groups, country (from sign up, if collected).

**Filters:** status (active, suspended, pending verification, deleted), joined date range, last active range (for example, inactive for 30 days), sign up source, role in any group.

**User detail page shows:**

- Profile basics: name, email, currency, plan year, joined date, last active
- Account status and history of status changes
- Groups the user belongs to, with their role in each
- Invite code used to join
- Counts only: goals created and completed, money goals, contributions logged, check-ins done
- Sign in history: last 10 sign ins with time, device type and rough location
- Admin notes: internal notes for support, visible only to admins
- Admin action history for this user

**Actions:**

- Suspend and reactivate, with a required reason
- Resend verification email
- Trigger a password reset email
- Force sign out of all sessions
- Change email (with verification)
- Merge duplicate accounts (super admin only)
- Export a copy of the user’s own data on their request (see section 3.10)
- Delete account (soft delete with a 30 day recovery window, then permanent, super admin only)

An admin never sees or sets a user’s password.

### 3.3 Groups

A table of every group space.

**Columns:** name, owner, member count, created date, last activity, status (active, suspended, closed), pending invites.

**Group detail page shows:**

- Owner and member list with roles and join dates
- Pending invites and their age
- Activity counts for the last 30 days (items completed, contributions logged)
- Status history and admin notes

**Actions:**

- Suspend or close a group, with a reason
- Transfer ownership when the owner’s account is gone or unreachable (super admin only, logged, and the new owner is notified)
- Remove a member on a verified request
- Revoke a pending group invite
- Delete a group permanently (super admin only)

Admins can see that a group has 40 goals and 12 contributions. They cannot open the goals or see the amounts.

### 3.4 Invite codes

Codes control who can create an account while sign up is invite only.

**Code fields:** code (readable, such as TWELVE-8F3K), label (for example “Lagos meetup”), max uses, uses so far, expiry date, status (active, exhausted, expired, revoked), created by, created date, note.

**Screen:**

- Table of all codes with filters by status and creator
- Create code: label, max uses (1 for a personal code, higher for shared codes), optional expiry, optional custom code text
- Bulk create: generate a batch of single use codes with a shared label, downloadable as a list
- Code detail: list of accounts created with it, with sign up date and current status
- Revoke a code instantly, which stops new sign ups but leaves existing accounts alone
- Edit max uses or expiry on an active code
- Duplicate a code with the same settings

**Rules:**

- Code checking and the use count increase happen in one atomic database step, so two people cannot take the last slot together.
- Codes are case insensitive and trimmed of spaces.
- Repeated wrong code attempts from one device or address are rate limited.

### 3.5 Sign up settings and waitlist

A small settings page controlling how people join.

- Sign up mode: invite code only, open sign up, or closed
- Waitlist: on or off, with a list of people who joined it
- Waitlist actions: approve one or many (sends an invite code or a sign up link), remove, export
- Allowed email domains (optional, for private pilots)
- Blocked email domains and disposable email blocking
- Require email verification before first sign in (on by default)

Changing the sign up mode is a logged action and needs the Admin role or higher.

### 3.6 Group invites

A read only view with limited actions of invites sent inside the app.

- Table of invites: group, invited email, sent by, role offered, status, sent date, expiry
- Statuses: pending, accepted, expired, revoked
- Actions: revoke, resend
- Invite health numbers: acceptance rate, average time to accept, expired without response

### 3.7 Activity feed

A live and searchable feed of key product events, taken from the `activity_log` table.

**Events captured:** sign up, sign in, sign out, email verified, password reset requested, group created, member invited, invite accepted, member removed, goal created, goal completed, money goal created, contribution logged, check-in completed, year rollover started.

**Each row shows:** time, event type, user, group (if any), and a safe summary such as “completed a goal”. The summary never includes the goal title or any amount.

**Filters:** event type, user, group, date range.

Use cases: confirm a user’s report, see the steps before a bug, watch a launch day in real time.

### 3.8 Security and abuse

- Failed sign in attempts by account and by address, with automatic temporary lockouts
- Suspicious activity flags: many accounts from one address, unusual invite volume, many invite code failures, rapid account creation
- Blocked list: addresses and email domains
- Locked accounts list with unlock action
- Session list per user with remote sign out
- Reports from users (for example “report this group” or “report a problem”) with a status workflow: new, in review, resolved

### 3.9 Support tools

- Global search across users by email or name, and groups by name
- Support notes on users and groups, with author and time
- Canned actions with a reason picker (suspend for abuse, suspend at user request, reactivate)
- A support inbox for messages sent through an in app “Contact support” form, with status, assignee and reply by email
- Permission explainer: for any user, a plain summary of what groups they can access and why, to help diagnose “I cannot see my group”

### 3.10 Data and privacy requests

- Data export request queue: the user asks inside the app, an admin approves, the system builds a file of the user’s own data and sends them a secure, expiring download link. The admin never opens the file.
- Deletion request queue: shows requests, the 30 day recovery window, and the permanent deletion date
- Consent and policy versions: which terms version each user accepted, and when

### 3.11 Announcements and messaging

- In app banner announcements with start and end dates, targeted to all users or a segment (new users, inactive 30 days, members of groups)
- Email broadcasts through the email provider, with unsubscribe handling
- Templates for system emails: verification, invite, password reset, monthly check-in reminder. Admins can edit wording but not remove required links
- Reminder settings: day of month for check-in reminders
- A send log showing what was sent, to how many people, and delivery results

### 3.12 Feature flags and product settings

- Turn features on or off for everyone or a percentage of users: for example, what if sliders, per person split, year rollover
- Default currency and supported currencies
- Default plan year
- Group limits: maximum members per group, maximum groups per user
- Maintenance mode banner and read only mode for planned upgrades

Every change is logged and can be reverted from the log.

### 3.13 Reports and exports

- Standard reports: user growth, activity, retention, invite code performance, group size distribution
- CSV export of lists (users, groups, codes, invites, waitlist) with only the columns shown on screen. Exports of lists containing email addresses need the Admin role and are logged.
- Scheduled weekly summary email to chosen admins
- No export contains goal, plan or money content

### 3.14 System health

- Error log grouped by type, with counts and last seen
- Email delivery status: sent, bounced, complained
- Background job status: reminders, rollovers, clean up of expired invites and codes
- Database health summary: connections and slow query count
- Link to the hosting and Neon dashboards for deeper checks

### 3.15 Admin management and audit log

- List of admin accounts with role, last sign in and two factor status
- Invite a new admin by email with a chosen role, change a role, deactivate an admin (super admin only)
- **Audit log:** an append only record of every admin action. Fields: time, admin, action, target (user, group, code, setting), reason, before and after values where relevant. It cannot be edited or deleted from the interface, and can be filtered and exported.

## 4. Data model additions

- `admin_roles`: user\_id, role (super\_admin, admin, support, viewer), created\_by, created\_at, active
- `admin_actions`: id, admin\_id, action, target\_type, target\_id, reason, before (JSON), after (JSON), created\_at (append only)
- `admin_notes`: id, target\_type (user or group), target\_id, author\_id, note, created\_at
- `invite_codes`: id, code, label, max\_uses, uses\_count, expires\_at, status, created\_by, created\_at, note
- `invite_code_uses`: id, code\_id, user\_id, used\_at
- `waitlist`: id, email, joined\_at, status (waiting, approved, removed), approved\_by, code\_id
- `user_status` field on profiles: active, suspended, pending\_verification, deleted, with `status_reason` and `status_changed_at`
- `space_status` field on spaces: active, suspended, closed
- `login_events`: id, user\_id, time, device\_type, approximate\_location, result (success, failed)
- `reports`: id, reporter\_id, target\_type, target\_id, message, status, assigned\_to, created\_at
- `support_messages`: id, user\_id (optional), email, subject, body, status, assigned\_to, created\_at
- `announcements`: id, title, body, audience, starts\_at, ends\_at, created\_by
- `feature_flags`: key, enabled, rollout\_percent, updated\_by, updated\_at
- `app_settings`: key, value, updated\_by, updated\_at
- `data_requests`: id, user\_id, type (export, delete), status, requested\_at, completed\_at

## 5. Access and privacy rules

- Admin routes check the admin role on the server for every request. Hiding menu items is not enough.
- Admin reads go through server side functions that return counts and metadata only. Admin roles are not granted direct read access to goals, plan items, money goals, contributions, finance profiles or check-ins. Row level security on those tables stays as it is in the main app, with no admin bypass.
- Admin writes go through narrow functions (for example `suspend_user`, `revoke_code`), each of which writes an `admin_actions` row in the same database transaction.
- The audit log table accepts inserts only. Updates and deletes are blocked at the database level.
- If a legal or safety situation ever requires viewing content, it needs a documented break glass step: super admin only, a written reason, a second admin’s approval, and a prominent audit entry. Build the log and the policy, not a quiet backdoor.
- Show user email addresses to Support and above, but mask them for the Viewer role.

## 6. Screens

1. Admin sign in with two factor
2. Overview
3. Users list and user detail
4. Groups list and group detail
5. Invite codes list, create and detail
6. Sign up settings and waitlist
7. Group invites
8. Activity feed
9. Security and abuse
10. Support inbox, reports and notes
11. Data and privacy requests
12. Announcements and email templates
13. Feature flags and product settings
14. Reports and exports
15. System health
16. Admin accounts and audit log

Desktop first, with a collapsible left sidebar. Tables need sorting, filters, saved filters, pagination and quick search. Every destructive action opens a confirmation dialog that requires a reason and, for permanent deletions, typing the target’s name.

## 7. Build order

1. Admin roles, admin route protection, two factor, audit log table and the write pattern for admin actions
2. Invite codes and sign up settings, because they gate the launch
3. Users list and detail with suspend, reactivate and password reset
4. Overview with the core counts
5. Groups list and detail with the basic actions
6. Activity feed and group invites view
7. Security and abuse tools, sessions, lockouts
8. Support inbox, notes and reports
9. Waitlist, announcements and email templates
10. Feature flags, reports, exports and system health
11. Data export and deletion request queues

Steps 1 to 4 are required for the first launch. The rest can follow in the first months.

## 8. Acceptance tests

- A Viewer cannot see an action button they are not allowed to use, and a direct request to that action is refused by the server.
- A normal user who opens an admin address is turned away and the attempt is logged.
- No admin screen, export or API response contains a goal title, plan text, savings amount, contribution amount, income figure or check-in text.
- Suspending a user ends their active sessions and blocks sign in, and reactivating restores access with their data untouched.
- Two people entering the last use of a code at the same moment result in one account, not two.
- Revoking a code blocks new sign ups with it and keeps existing accounts.
- Every admin action creates exactly one audit entry, and an attempt to edit or delete an audit entry fails.
- The last super admin cannot remove their own role.
- A deleted account can be recovered within 30 days and is permanently removed after.

## 9. Later ideas

- Customer support chat inside the app
- Cohort based retention and funnel analysis
- Automatic anomaly alerts to email or messaging apps
- Role based access with custom permission sets
- Region and language reporting
