# Year Planner: Full Build Brief

Build brief for Antigravity. A multi-user yearly planning app with goals, a quarterly and monthly plan, and a smart savings calculator. Each person has a private space, and anyone can open a group (a couple, a family, friends) where everything is shared.

## 1. Product summary

A web app where people set goals for the year, break them into quarterly and monthly steps, and plan money for each goal. The app calculates how much to save per month for every money goal and warns when the numbers do not add up.

Two kinds of space:

- **Personal space:** only the owner can see it.
- **Group space:** created by any user, members are invited, and everyone in the group sees and edits the same goals, plan and savings.

A user can belong to one personal space and many groups, and switches between them from a space switcher in the sidebar.

## 2. Recommended stack

- Next.js (App Router) and TypeScript, with Drizzle ORM for schema and migrations
- Neon for Postgres and row level security, with Neon Managed Better Auth for sign in
- Tailwind CSS
- Deploy on Vercel
- All savings calculations are plain TypeScript functions, kept in one tested module. No AI is needed in version 1.

### Neon setup notes

- Create one Neon project with a development branch and a production branch. Test every policy change on a branch with two test users in two different groups before it reaches production data.
- Neon Managed Better Auth issues the signed token that carries the user id and keeps users in the project database. Confirm Google sign in and email invite support against the current Neon Auth docs during setup.
- The Next.js server reaches the database with Drizzle. Each user request runs as the limited authenticated role with that user’s id set, so the policies apply. Never use the owner connection for user requests.
- Policies read the user id with `auth.user_id()`, wrapped in a SELECT so Postgres evaluates it once per query instead of once per row.
- Membership checks go through a `SECURITY DEFINER` function, `is_space_member(space_id)`, so policies on `space_members` do not call themselves in a loop.
- Reference: [Neon row level security guide](https://neon.com/docs/guides/row-level-security).

## 3. Core concept: Spaces

Everything in the app belongs to a **space**. A space is either type `personal` or type `group`. Every query is scoped by space id, and access is enforced by row level security, not only in the UI.

### Tables

- `profiles`: id (the Neon Auth user id), display\_name, avatar\_url, currency (default NGN), created\_at
- `spaces`: id, name, type (personal or group), owner\_id, plan\_year, currency, created\_at
- `space_members`: space\_id, user\_id, role (owner, admin, member), joined\_at
- `invites`: id, space\_id, email, token, role, status (pending, accepted, revoked), expires\_at
- `goals`: id, space\_id, title, description, category, owner\_user\_id (null means shared by all), target\_date, status (not\_started, in\_progress, done), priority, created\_by, created\_at, completed\_at
- `goal_steps`: id, goal\_id, title, done, due\_month, sort\_order
- `plan_items`: id, space\_id, goal\_id (optional), title, level (year, quarter, month), quarter (1 to 4), month (1 to 12), done, carried\_over\_from (optional), notes
- `money_goals`: id, space\_id, goal\_id (optional link), name, target\_amount, saved\_so\_far, deadline, priority, type (one\_off, recurring), recurrence (monthly, yearly), currency, exchange\_rate (optional)
- `contributions`: id, money\_goal\_id, user\_id, amount, month, note, created\_at
- `finance_profile`: id, space\_id, monthly\_income, monthly\_fixed\_expenses, updated\_at
- `checkins`: id, space\_id, month, wins, misses, next\_month\_focus, created\_at
- `activity_log`: id, space\_id, user\_id, action, entity, created\_at

### Access rules (row level security)

- A user can read a space only if they are in `space_members` for it.
- Personal spaces have exactly one member, the owner, and cannot be shared or have invites.
- Members can create, edit and tick items. Only owner and admin can invite, remove members, rename the space, or delete it.
- The owner cannot be removed. Ownership can be transferred.
- Deleting a group space requires typed confirmation.
- Every table with a `space_id` has one policy that allows access only when `is_space_member(space_id)` is true, and writes check the same condition so a user cannot move a row into a space they do not belong to.
- Personal spaces use the same policy. They simply have one member.

## 4. Features

### 4.1 Auth and onboarding

- Email and password plus Google sign in.
- On first sign in, auto create the personal space.
- Onboarding asks: name, currency, plan year, and whether to start personal only or create a group now.

### 4.2 Space switcher and groups

- Sidebar switcher listing Personal and every group.
- Create group: name, plan year, currency.
- Invite by email link or shareable invite link with role. Invite acceptance works for existing and new users.
- Members page: list, roles, remove, leave group.
- Optional per goal visibility inside a group: shared with everyone, or only for the person who owns it. Keep this behind a toggle, default shared.

### 4.3 Goals

- Create, edit, delete goals with category, owner (me, partner or member, or everyone), target date and priority.
- Tick to complete, with a completion date.
- Optional steps inside a goal with a progress bar.
- Filters: category, owner, status, quarter.
- Goals with a money component link to a money goal, and show the savings status inside the goal card.

### 4.4 Year plan

- Year view: the outcomes wanted by December.
- Quarter view: four columns, each with its items.
- Month view: twelve months, each with tasks, drag and drop between months.
- Any plan item can link to a goal.
- Unfinished items at month end are flagged and offered a one click carry over to next month.
- Template starter: “Break this goal into quarters” creates four draft items the user edits.

### 4.5 Money planner (the smart part)

Each money goal has a name, target amount, deadline, amount already saved, priority and type.

**Core calculation**

```
months_left = whole months from today (or plan start) to deadline, minimum 1
remaining = target_amount - saved_so_far
monthly_needed = remaining / months_left
```

**Status per goal**

- Expected saved by now = target\_amount x (months elapsed / total months)
- Compare with actual contributions: ahead, on track, or behind
- If behind, recalculate monthly\_needed on what is left and show the catch up amount

**Whole space summary**

- Total monthly savings needed across all goals
- Income check: monthly\_income minus fixed expenses minus total monthly savings needed. Show surplus or a shortfall.
- If there is a shortfall, say so in plain words and show the size of the gap.

**Smart behaviours**

1. **Priority funding.** When income cannot cover everything, fund goals in priority order and show which deadlines slip and by how many months.
2. **What if sliders.** On any goal, change the deadline or price and see the new monthly figure live, without saving. A Save button commits it.
3. **Recurring costs.** Rent and similar items are handled as monthly or yearly recurring amounts, and a yearly cost is divided across twelve months.
4. **Contribution log.** Members log what they put in each month. Progress comes from logged contributions, not assumptions.
5. **Foreign currency goals.** A goal can be in another currency with an exchange rate field. Show the naira equivalent and let the user update the rate.
6. **Per person split in groups.** Optional: split a goal’s monthly amount evenly, by income ratio, or custom percentages, and show each member’s share.
7. **Deadline in the past or tiny runway.** Handle with a clear warning, not a crash or an absurd number.

### 4.6 Dashboard home

Per space:

- Goals done versus total, with a progress ring
- This month’s plan items
- Savings progress per money goal
- Total monthly savings needed and the income check result
- One status line: “On track”, “Slightly behind” or “Off track”
- Recent activity (in groups)

### 4.7 Monthly check-in

- A guided page near month end: what was completed, what was missed, contributions logged, and a form for wins, misses and next month focus.
- In groups, everyone can add their own notes.
- Email or in app reminder on the 25th of each month.

### 4.8 Year rollover

- At the end of the year, allow “Start next year” which copies unfinished goals and recurring money goals into a new plan year while keeping the old year as an archive.

## 5. Screens

1. Sign in and onboarding
2. Dashboard
3. Goals list and goal detail
4. Year plan (quarter and month views)
5. Money planner (list, goal detail with sliders, summary and income check)
6. Contributions log
7. Monthly check-in
8. Members and invites (groups only)
9. Space settings
10. Profile settings

Mobile first. Both partners will mostly tick things off from their phones, so large tap targets and a fast add goal button are important.

## 6. Design direction

- Clean, calm and encouraging. Light and dark mode.
- Progress should feel rewarding: progress rings, subtle completion animation when a goal is ticked.
- Money figures always formatted with thousands separators and the space currency symbol.
- Plain language everywhere. Say “You need to save 450,000 a month to reach this by June” rather than showing only a number.

## 7. Build order

1. Neon project, Managed Better Auth, Drizzle schema and migrations, profiles, spaces, space switcher, row level security
2. Goals with tick off and steps
3. Money planner with the core calculation, status and income check
4. Year plan with quarter and month views
5. Groups: invites, members, roles
6. Contribution log, what if sliders, priority funding
7. Dashboard, check-ins, reminders
8. Year rollover, polish, onboarding

## 8. Acceptance tests

- A user in two groups never sees data from a group they are not in, verified by direct database queries as well as the UI.
- Example: house price 60,000,000, saved 6,000,000, deadline June, today in January gives about 9,000,000 a month needed for 6 months left (rounding rules documented).
- Changing the deadline slider updates the monthly figure instantly.
- Total needed above available surplus shows a shortfall message and the priority funding view.
- Removing a member keeps their contributions and history but removes access.
- Accepting an invite as a brand new user lands them in the group after sign up.

## 9. Later ideas

- Native mobile app
- Shareable read only year summary
- Bank or wallet connection for automatic contributions
- Premium tier for large groups and extra history
