# RSG Karachi 2026 – Session Feedback

A sprint training project. This is a small public page where attendees of Regional Scrum Gathering® Karachi 2026 rate a session from 1 to 5 stars and can leave a comment, so organizers know which talks were valuable.

## User story

> As an attendee, I want to rate a session from 1 to 5 stars and leave an optional comment, so that organizers know which talks were valuable.

**Acceptance criteria**
- Given I open the page, when I select a session, a 1 to 5 star rating and a comment box appear.
- Given I submit with no rating, I see "Please choose a rating" and nothing is saved.
- Given my comment passes 280 characters, I see a counter and cannot exceed the limit.

**Out of scope:** login, and editing feedback after submission.

## How it works

| Part | Where |
|---|---|
| Page (static HTML/CSS/JS, no build step) | `docs/`, served by GitHub Pages |
| Session list (from agilegatherings.pk/agenda, 12 Dec 2026) | `docs/sessions.js` |
| Storage | Supabase table `feedback`, written through its REST API (`docs/storage.js`) |
| Supabase connection settings | `docs/config.js` |
| Database setup and security rules | `supabase/schema.sql` |

- **Who can do what:** the page uses Supabase's public *anon* key. The table's row-level security lets that key **insert only**, so attendees can't read, change or delete anyone's feedback.
- **Duplicate guard:** each browser gets a random device id, and the database allows one rating per device per session. Rated sessions show "Rated ✓".
- **Preview mode:** while `docs/config.js` is empty, feedback is saved in your own browser only. That makes it easy to try the page out.

## Setup (one time)

1. Create a free project at <https://supabase.com>.
2. In **SQL Editor → New query**, paste `supabase/schema.sql` and click **Run**.
3. In **Project Settings → API**, copy the **Project URL** and the **anon public** key into `docs/config.js`. Never use the `service_role` key.
4. Commit and push. GitHub Pages republishes in about a minute.

## Reading results (organizers)

In Supabase, open **Table Editor → session_results** for each session's average rating, number of ratings and comments. **Table Editor → feedback** has every individual submission.

## Run locally

```bash
python3 -m http.server 8765 --directory docs
```

Then open <http://localhost:8765>.
