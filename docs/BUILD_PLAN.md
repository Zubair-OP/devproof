# DevProof

A blogging platform for developers where code examples run inside the post and get tested every day, so readers know whether a tutorial still works.

This file is the full build plan. Claude Code must read all of it before writing any code.

---

## 1. Rules for Claude Code

1. Build **one phase at a time**, in order. When a phase is done, stop and wait for me to say "next phase".
2. Before each phase, show a short plan: files you will create, packages you will install, and any decision I need to make.
3. A phase is done only when every item under its "Done when" list passes. Run the checks yourself and show me the result. Never tick a box you have not tested.
4. After each phase:
   - Tick the box in the Progress section below.
   - Write `docs/learn/phase-N.md` in simple Hinglish (Roman script). Cover what was built, why it was built this way, the 3 most important files, and 5 interview questions with short answers.
   - Suggest a commit message. Commit only after I approve.
5. Check the current official docs before setting up Next.js, Supabase, Prisma, Tailwind or Sandpack. Do not rely on memory for setup steps.
6. Never print, commit or log secrets. Do not open my `.env` files. Keep `.env.example` files updated with empty values.
7. Never run a command that resets or drops the database without asking me first.
8. Do not add features that are not in this file. Write ideas in `docs/later.md`.
9. If something here is wrong, outdated or conflicts with itself, stop and tell me. Do not guess silently.
10. Keep code simple and readable. I must be able to explain every file in an interview.
11. Do not use em dashes in UI text, docs or comments.

## 2. Progress

- [x] Phase 0: Project setup
- [x] Phase 1: UI research and design system
- [x] Phase 2: Database and auth
- [x] Phase 3: Posts, editor and versions
- [x] Phase 4: Public pages, basic SEO and first deploy
- [x] Phase 5: Runnable code
- [ ] Phase 6: Daily verification
- [x] Phase 7: Community features and search
- [x] Phase 8: Dashboards, analytics and admin
- [x] Phase 9: Security, caching and full testing
- [ ] Phase 10: Launch

## 3. What we are building

**Problem:** Coding tutorials get old. Packages change, the code breaks, and neither the reader nor the author finds out.

**Solution:**

1. An author writes a post in Markdown and marks some code blocks as runnable.
2. A reader runs and edits that code inside the post. The author's original never changes.
3. Every night the platform runs the published code with the latest package versions.
4. Each code block shows a badge: Working, Broken or Not checked.
5. If working code breaks, the author gets an email.

Steps 3 to 5 are the heart of the project. If time runs short, cut from Phases 7 and 8, never from Phase 6.

**Roles**

| Role | Can do |
|---|---|
| Visitor | Read posts, run code, search |
| Reader | Everything above, plus comment, like, bookmark and report |
| Author | Everything above, plus write and manage own posts |
| Admin | Everything above, plus manage users, posts, comments and reports |

A new user starts as Reader. The "Start writing" button makes them an Author. Only an existing admin can make another admin. Create the first admin with a one-time script.

**Not in version 1:** languages other than JavaScript, payments, AI features, mobile app, real-time chat, team accounts, newsletters.

## 4. Tech stack

| Part | Tool |
|---|---|
| Language | TypeScript in strict mode |
| Frontend | Next.js 16 or newer stable, App Router |
| Styling | Tailwind CSS and shadcn/ui, restyled with our own design tokens |
| Client data | TanStack Query |
| Forms | React Hook Form and Zod |
| Markdown editor | CodeMirror |
| Markdown rendering | react-markdown, remark-gfm, rehype-sanitize, Shiki |
| Runnable code | Sandpack (`@codesandbox/sandpack-client`) with our own UI, packages from esm.sh |
| Backend | Node.js LTS and Express |
| Database | Supabase PostgreSQL |
| ORM | Prisma 7 |
| Auth | Supabase Auth |
| Images | Supabase Storage |
| Cache and rate limits | Redis (Upstash) |
| Email | Resend |
| Daily checks | GitHub Actions and Docker |
| Tests | Vitest, Supertest, Playwright |
| Hosting | Vercel for web, Render for API |

**Setup notes**

- **Next.js:** request interception goes in `proxy.ts`. The old `middleware.ts` name is deprecated.
- **Prisma:** stay on version 7 even if a newer major version exists. Pin it. Version 7 needs a driver adapter (`@prisma/adapter-pg`), and the CLI connection URL lives in the Prisma config file, not in `schema.prisma`.
- **Supabase keys:** use the new publishable and secret keys, not the old `anon` and `service_role` keys.
- **Supabase connections:** the app uses the transaction pooler (port 6543). Migrations use the session pooler (port 5432).
- **Sandpack:** we use only its isolated frame. Its own Babel is too old for `?.`, `??` and top-level `await`, so the browser runs the code as a normal module and gets packages from esm.sh.

## 5. Architecture

```text
Browser
  |-- Supabase Auth       login, signup, tokens
  |-- Next.js (Vercel)    pages and UI
  |-- Express (Render)    all business logic
         |-- Supabase PostgreSQL through Prisma
         |-- Supabase Storage
         |-- Redis
         |-- Resend

GitHub Actions, nightly
  1. fetch   asks the API which snippets to test    has the verifier secret
  2. run     runs the code inside Docker            has NO secrets
  3. report  sends the results to the API           has the verifier secret
```

**Boundaries that must not be broken**

- Supabase tells us who the user is. Express decides what the user can do.
- The frontend uses Supabase only for auth. All other data goes through Express. For image uploads, Express gives the browser a short-lived signed upload URL.
- User code never runs on the Express server or on the Next.js server.

## 6. Folder structure

Use npm workspaces.

```text
devproof/
├── README.md
├── CLAUDE.md
├── package.json
├── .github/workflows/
│   ├── ci.yml
│   └── verify-snippets.yml
├── docs/
│   ├── design/
│   │   ├── references/          # screenshots I add
│   │   └── design-system.md
│   ├── learn/                   # one Hinglish note per phase
│   └── later.md
├── packages/
│   └── shared/src/
│       ├── schemas/             # Zod schemas used by web and API
│       ├── snippets/            # reads runnable blocks from Markdown
│       └── types/
└── apps/
    ├── web/
    │   ├── proxy.ts
    │   ├── app/
    │   │   ├── (public)/        # home, post, tag, author, search
    │   │   ├── (auth)/          # login, signup, reset password
    │   │   ├── (author)/        # editor and author dashboard
    │   │   ├── admin/
    │   │   ├── sitemap.ts
    │   │   └── robots.ts
    │   ├── components/
    │   │   ├── ui/
    │   │   ├── post/
    │   │   ├── editor/
    │   │   └── snippet/
    │   ├── lib/                 # API client, Supabase clients, helpers
    │   └── tests/e2e/
    ├── api/
    │   ├── prisma/
    │   │   ├── schema.prisma
    │   │   ├── migrations/
    │   │   └── seed.ts
    │   ├── prisma.config.ts
    │   ├── src/
    │   │   ├── config/          # checked environment variables
    │   │   ├── middleware/      # auth, roles, validation, errors, limits
    │   │   ├── modules/         # one folder per feature
    │   │   │   ├── profiles/
    │   │   │   ├── posts/
    │   │   │   ├── snippets/
    │   │   │   ├── verifier/
    │   │   │   ├── comments/
    │   │   │   ├── reactions/
    │   │   │   ├── search/
    │   │   │   ├── analytics/
    │   │   │   └── admin/
    │   │   ├── lib/             # prisma, supabase, redis, email
    │   │   ├── app.ts
    │   │   └── server.ts
    │   └── tests/
    └── verifier/
        ├── Dockerfile
        ├── src/
        │   ├── fetch.ts
        │   ├── run.ts
        │   └── report.ts
        └── tests/
```

Each API module has `routes`, `controller` and `service` files. Routes set up middleware, controllers handle the request and response, services hold the logic and call Prisma.

## 7. Database schema

Start from this schema. If you need to change it, explain why first.

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum Role {
  READER
  AUTHOR
  ADMIN
}

enum PostStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum SnippetStatus {
  NOT_CHECKED
  WORKING
  BROKEN
}

enum CheckResult {
  PASSED
  FAILED
  SYSTEM_ERROR
}

enum ReportStatus {
  OPEN
  RESOLVED
  DISMISSED
}

model Profile {
  id          String     @id @db.Uuid // same ID as the Supabase Auth user
  username    String     @unique
  displayName String
  bio         String?
  avatarUrl   String?
  role        Role       @default(READER)
  isBanned    Boolean    @default(false)
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
  posts       Post[]
  comments    Comment[]
  likes       Like[]
  bookmarks   Bookmark[]
  reports     Report[]
}

model Post {
  id                 String        @id @default(uuid()) @db.Uuid
  authorId           String        @db.Uuid
  slug               String        @unique
  title              String
  excerpt            String?
  coverImageUrl      String?
  draftContent       String
  draftTags          String[]      // PostTag changes only on publish
  status             PostStatus    @default(DRAFT)
  publishedVersionId String?       @unique @db.Uuid
  publishedAt        DateTime?
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt
  author             Profile       @relation(fields: [authorId], references: [id])
  publishedVersion   PostVersion?  @relation("PublishedVersion", fields: [publishedVersionId], references: [id], onDelete: SetNull)
  versions           PostVersion[] @relation("PostVersions")
  tags               PostTag[]
  comments           Comment[]
  likes              Like[]
  bookmarks          Bookmark[]
  views              PostView[]
  reports            Report[]

  @@index([authorId, updatedAt])
  @@index([status, publishedAt])
  @@index([createdAt])
}

model PostVersion {
  id           String    @id @default(uuid()) @db.Uuid
  postId       String    @db.Uuid
  number       Int
  title        String
  excerpt      String?
  coverImageUrl String?
  content      String
  changeNote   String?
  createdAt    DateTime  @default(now())
  post         Post      @relation("PostVersions", fields: [postId], references: [id], onDelete: Cascade)
  publishedFor Post?     @relation("PublishedVersion")
  snippets     Snippet[]
  search       Unsupported("tsvector")? // PostgreSQL fills it from title, excerpt and content

  @@unique([postId, number])
  @@index([search], type: Gin)
}

model Snippet {
  id             String        @id @default(uuid()) @db.Uuid
  versionId      String        @db.Uuid
  key            String
  code           String
  packages       String[]
  expectedOutput String?
  checkEnabled   Boolean       @default(true)
  status         SnippetStatus @default(NOT_CHECKED)
  lastCheckedAt  DateTime?
  lastTriedAt    DateTime?     // the queue sorts by it, so system errors cannot block it
  version        PostVersion   @relation(fields: [versionId], references: [id], onDelete: Cascade)
  checks         CheckRun[]

  @@unique([versionId, key])
  @@index([checkEnabled, lastTriedAt])
}

model CheckRun {
  id               String      @id @default(uuid()) @db.Uuid
  snippetId        String      @db.Uuid
  runId            String
  result           CheckResult
  output           String?
  errorMessage     String?
  nodeVersion      String?
  resolvedPackages Json?
  durationMs       Int?
  alertSentAt      DateTime?
  createdAt        DateTime    @default(now())
  snippet          Snippet     @relation(fields: [snippetId], references: [id], onDelete: Cascade)

  @@unique([snippetId, runId])
  @@index([snippetId, createdAt])
}

model Tag {
  id    String    @id @default(uuid()) @db.Uuid
  name  String    @unique
  slug  String    @unique
  posts PostTag[]
}

model PostTag {
  postId String @db.Uuid
  tagId  String @db.Uuid
  post   Post   @relation(fields: [postId], references: [id], onDelete: Cascade)
  tag    Tag    @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([postId, tagId])
  @@index([tagId])
}

model Comment {
  id        String    @id @default(uuid()) @db.Uuid
  postId    String    @db.Uuid
  authorId  String    @db.Uuid
  parentId  String?   @db.Uuid
  body      String
  deletedAt DateTime?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  post      Post      @relation(fields: [postId], references: [id], onDelete: Cascade)
  author    Profile   @relation(fields: [authorId], references: [id])
  parent    Comment?  @relation("Replies", fields: [parentId], references: [id], onDelete: Cascade)
  replies   Comment[] @relation("Replies")
  reports   Report[]

  @@index([postId, createdAt])
  @@index([parentId, createdAt])
  @@index([createdAt])
}

model Like {
  postId    String   @db.Uuid
  userId    String   @db.Uuid
  createdAt DateTime @default(now())
  post      Post     @relation(fields: [postId], references: [id], onDelete: Cascade)
  user      Profile  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([postId, userId])
}

model Bookmark {
  postId    String   @db.Uuid
  userId    String   @db.Uuid
  createdAt DateTime @default(now())
  post      Post     @relation(fields: [postId], references: [id], onDelete: Cascade)
  user      Profile  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([postId, userId])
  @@index([userId, createdAt])
}

model PostView {
  id          String   @id @default(uuid()) @db.Uuid
  postId      String   @db.Uuid
  visitorHash String
  day         DateTime @db.Date
  readSeconds Int      @default(0)
  maxScroll   Int      @default(0)
  post        Post     @relation(fields: [postId], references: [id], onDelete: Cascade)

  @@unique([postId, visitorHash, day])
}

model Report {
  id         String       @id @default(uuid()) @db.Uuid
  reporterId String       @db.Uuid
  postId     String?      @db.Uuid
  commentId  String?      @db.Uuid
  reason     String
  note       String?
  status     ReportStatus @default(OPEN)
  createdAt  DateTime     @default(now())
  reporter   Profile      @relation(fields: [reporterId], references: [id])
  post       Post?        @relation(fields: [postId], references: [id], onDelete: Cascade)
  comment    Comment?     @relation(fields: [commentId], references: [id], onDelete: Cascade)

  @@unique([postId, reporterId]) // one report for each user and post, also for comments
  @@unique([commentId, reporterId])
  @@index([status])
}
```

**Database rules**

- Turn off the Supabase Data API. Also enable RLS on every table with no public policies, as a second layer of safety.
- `title`, `excerpt`, `coverImageUrl`, `draftContent` and `draftTags` on `Post` are the draft and change on every autosave. A `PostVersion` never changes after it is created.
- Public pages read the published `PostVersion` and `PostTag`, never the draft fields.
- Snippets belong to a version, so old results stay correct when the author edits the post.

## 8. Runnable code format

Authors mark a code block as runnable inside Markdown. Markdown stays the single source of truth.

````markdown
```js run name=sum-numbers packages=lodash
import _ from "lodash";
console.log(_.sum([1, 2, 3]));
```

```output for=sum-numbers
6
```
````

Rules:

- `run` makes the block runnable. Blocks without it are plain code.
- `name` is required and must be unique in the post.
- `packages` is optional, comma separated, 5 at most. Accept valid npm package names only. Reject URLs, Git links and file paths.
- The `output` block is optional. When present, the daily check compares it with the real output.
- Add `check=off` for code that should run for readers but skip the daily check.
- Code must work in both the browser and Node.js. Code that needs the DOM or an external API uses `check=off` and shows "Not checked".
- Show clear errors in the editor when the format is wrong.

## 9. API routes

Prefix every route with `/api/v1`. Use one error format everywhere:

```json
{ "error": { "code": "POST_NOT_FOUND", "message": "This post does not exist." } }
```

| Method and route | Access |
|---|---|
| `GET /health` | Public |
| `GET /me` (creates the profile on first login) | Logged in |
| `PATCH /me` | Logged in |
| `POST /me/become-author` | Logged in |
| `GET /profiles/:username` | Public |
| `GET /posts`, `GET /posts/:slug` | Public |
| `POST /posts` | Author |
| `GET /me/posts`, `GET /me/posts/:id` | Author |
| `PATCH /posts/:id` (autosave) | Owner |
| `POST /posts/:id/publish` | Owner |
| `POST /posts/:id/archive` | Owner or admin |
| `DELETE /posts/:id` | Owner or admin |
| `GET /posts/:id/versions`, `GET /posts/:id/versions/:number` | Public for published posts |
| `POST /uploads/sign` | Author |
| `GET /snippets/:id/checks` | Public for published posts |
| `GET /posts/:id/comments` | Public |
| `POST /posts/:id/comments` | Logged in |
| `PATCH /comments/:id`, `DELETE /comments/:id` | Owner, admin can delete |
| `GET /posts/:id/reactions` (like count, and the own choice of a logged in user) | Public |
| `PUT` and `DELETE /posts/:id/like` | Logged in |
| `PUT` and `DELETE /posts/:id/bookmark` | Logged in |
| `GET /me/bookmarks` | Logged in |
| `GET /tags`, `GET /search?q=` | Public |
| `POST /posts/:id/views` | Public, rate limited |
| `GET /me/analytics` | Author |
| `POST /reports` | Logged in |
| `GET /admin/users`, `/admin/posts`, `/admin/comments`, `/admin/reports` | Admin |
| `PATCH /admin/users/:id` (role or ban), `PATCH /admin/reports/:id` (status) | Admin |
| `GET /internal/verifier/queue`, `POST /internal/verifier/results` | Verifier secret |

Use cursor pagination for lists. Validate every body, query and param with Zod.

## 10. UI and design

The UI must look professional and modern, and feel made for developers who read and write a lot.

**Skills**

1. Before any UI work, list the skills available in this Claude Code setup and tell me which ones you will use.
2. Use `frontend-design` if it is installed, along with my other UI skills that fit.
3. If skills disagree, this file wins.

**Research first**

1. Search the web for good blog and developer publishing UI. Try Dribbble, Pinterest, Behance, Awwwards and real developer blogs.
2. Some of these sites block automated tools or need a login. If one does not open, move to another. Do not try to get around the block.
3. Check `docs/design/references/` for screenshots I added. Those come first.
4. Pick 4 to 6 references. For each, write the link and one specific thing worth learning from it, such as spacing, type scale or card layout.
5. Use them for ideas only. Do not copy a full layout, logo, illustration or image.

**Then propose**

Show me **2 different design directions** with colors, fonts, layout idea and a home page preview. Build nothing else until I pick one. Save the choice in `docs/design/design-system.md`.

**Quality rules**

- Reading comes first. Post text is 17 to 19px on desktop with 60 to 75 characters per line.
- The verification badge is the signature element. Make it memorable. Use icon and text, never color alone.
- Use one accent color with purpose. Avoid default purple gradients, glass cards everywhere, emoji icons and a generic three-card hero.
- Support light and dark mode using tokens.
- Design loading, empty, error and success states for every screen.
- Work well at 360px, 768px and 1280px with no sideways page scroll.
- Meet WCAG AA contrast, show visible focus and support full keyboard use.
- Keep motion short and respect `prefers-reduced-motion`.
- No fake stats, fake testimonials or lorem ipsum.

**Screens:** home, post, tag, author profile, search, login, signup, reset password, editor, author dashboard, version diff, bookmarks, settings, admin, 404.

---

# Build phases

## Phase 0: Project setup

**Shared**
- Create the npm workspaces and folders from Section 6.
- Add TypeScript, ESLint, Prettier, `.gitignore` and `.env.example` files.
- Create a short `CLAUDE.md` that points to this file and lists the main commands.

**Backend**
- Express app with Helmet, CORS for the web origin only, JSON size limit, request logging, error handler and `/health`.
- Check environment variables with Zod at startup.

**Frontend**
- Next.js app with Tailwind and shadcn/ui.

**CI**
- GitHub Actions workflow for lint, type check, tests and build.

**Done when**
- [x] `npm run dev` starts web and API together.
- [x] `/health` returns 200.
- [x] Lint, type check, tests and build pass.

## Phase 1: UI research and design system

**Frontend**
- Follow Section 10: skills, research, 2 directions, my approval.
- Add design tokens for color, type, spacing, radius and shadow.
- Build base components: button, input, textarea, select, dialog, tabs, toast, avatar, tag, skeleton, empty state, post card and verification badge.
- Build static versions of the home, post and editor screens with realistic sample content.

**Done when**
- [x] I approved the direction.
- [x] The 3 screens look right at 360px, 768px and 1280px in light and dark mode.
- [x] Keyboard navigation and contrast are checked.

## Phase 2: Database and auth

**Backend**
- Set up Prisma, the first migration, RLS and seed data.
- Auth middleware: read the Bearer token, verify it with Supabase `getClaims`, then load the profile from our database.
- Role and ownership middleware. Read the role from the `Profile` table only, never from `user_metadata`.
- Block banned users from all write actions.
- Build the `/me` routes and the first-admin script.

**Frontend**
- Email signup, login, logout and password reset with Supabase Auth.
- Session refresh in `proxy.ts`, following the current Supabase guide for Next.js.
- Settings page and "Start writing" action.
- Add Google login only after email login works.

**Done when**
- [x] Signup creates exactly one profile, even with two requests at the same time.
- [x] Missing, invalid and expired tokens return 401.
- [x] A Reader gets 403 on Author routes.
- [x] A user cannot change their own role to Admin.
- [x] The database cannot be read using the publishable key.

## Phase 3: Posts, editor and versions

**Backend**
- Create, autosave, publish, archive and delete posts.
- Publishing runs in one transaction: validate, create the next version, save its snippets, update the post.
- Make unique slugs. Keep the slug fixed after first publish.
- Signed image uploads. Allow JPEG, PNG and WebP up to 5 MB.

**Frontend**
- Markdown editor with live preview, toolbar, image upload, tags, cover and excerpt.
- Autosave 2 seconds after typing stops. Show Saving, Saved and Failed states.
- Warn before leaving with unsaved changes.
- Version history with a diff view.

**Done when**
- [x] Refreshing the page does not lose saved work.
- [x] Editing a published post does not change the public page until it is published again.
- [x] One author cannot read or edit another author's draft.
- [x] Scripts and unsafe HTML inside Markdown do not run.

## Phase 4: Public pages, basic SEO and first deploy

**Backend**
- Public post list with tag and author filters, single post and profile routes.

**Frontend**
- Home, post, tag and author pages, rendered on the server.
- Post page with table of contents, reading time, copy code button and author box.

**Basic SEO only**
- Unique title and description on every public page.
- Canonical URL, Open Graph and Twitter tags.
- `sitemap.xml` and `robots.txt`.
- `BlogPosting` structured data on posts.
- One `h1` per page, correct heading order and image alt text.
- `noindex` on drafts, dashboard, admin and auth pages.

Advanced SEO comes later. Do not build it now.

**Deploy**
- Deploy web to Vercel and the API to Render. Guide me step by step and let me enter all secrets myself.

**Done when**
- [x] The post content is visible in the page source without JavaScript.
- [x] Draft and archived posts return 404 to the public.
- [x] Lighthouse on the live post page: SEO 95+, Accessibility 95+, Performance 85+.

## Phase 5: Runnable code

**Shared**
- Build the parser for Section 8 with unit tests for valid and invalid input.

**Frontend**
- Runnable block with editor, Run, Reset, Copy and a console.
- Load Sandpack only when the reader clicks Run or the block comes near the screen.
- Show loading, runtime error and "sandbox failed to load" states. The code must stay readable if the sandbox fails.
- Editor button to insert a runnable block, with inline format errors.

**Done when**
- [x] A reader can run, edit and reset code without changing the saved post.
- [x] A post with 5 runnable blocks still scrolls smoothly.
- [x] The author can test a block before publishing.

## Phase 6: Daily verification

The most important phase. Explain the security design to me before coding.

**Workflow: three separate jobs**

1. **fetch:** uses the verifier secret to get the snippets and saves them as an artifact.
2. **run:** has no secrets and read-only repository permission. Runs each snippet and saves the results as an artifact.
3. **report:** uses the verifier secret to send the results to the API.

Run it every night and allow manual runs. Do not let two runs overlap. Process 100 snippets per run at most, oldest check first.

**Safety rules for the run job**

- Use a new Docker container for each snippet.
- Install packages in a separate step with network on and install scripts turned off.
- Run the code with network off, a non-root user, a read-only file system, a small temp folder, all Linux capabilities dropped, 256 MB memory, 1 CPU and a process limit.
- Stop after 10 seconds. Keep only the first 10 KB of output.
- Pass code as a file. Never build a shell command from user input.

**Backend**
- Queue route returns enabled snippets from the current published version only.
- Results route checks the secret with a timing-safe comparison, validates everything and ignores duplicate results for the same run. Treat all results as untrusted text.
- Status rules:

| Result | Badge |
|---|---|
| Exit code 0, and output matches if expected output exists | Working |
| Code error, timeout or wrong output, twice in a row in the same run | Broken |
| npm, Docker or network problem on our side | Keep the old badge, save as `SYSTEM_ERROR` |

- Send one email when a snippet moves from Working to Broken. Do not email again while it stays broken.

**Frontend**
- Badge on every runnable block with the last checked time.
- Post summary, such as "3 of 4 examples working".
- Details panel with Node.js version, package versions, error and last 10 checks.
- Broken snippets shown first in the author dashboard.

**Known limits**
- GitHub can delay scheduled runs, and it disables schedules in public repositories after 60 days without activity. Show the real last checked time, and never write "checked today" unless it is true.
- The API may be asleep on a free host. Retry the fetch and report steps with a delay.

**Done when**
- [x] A working snippet gets Working and a snippet that throws gets Broken.
- [x] An infinite loop is stopped and does not block other snippets.
- [x] Test snippets cannot reach the internet or read any secret.
- [x] An npm outage does not mark good code as broken.
- [x] Exactly one email is sent when a snippet breaks.
- [x] Fixing and publishing the post returns the badge to Working after the next check.

## Phase 7: Community features and search

**Backend**
- Comments with one level of replies. A deleted comment that has replies shows "Comment deleted".
- Likes and bookmarks that are safe to call twice.
- PostgreSQL full-text search on title, excerpt and published content, with an index. Use parameterized queries only.
- Reports for posts and comments.

**Frontend**
- Comments, like and bookmark buttons with instant updates that roll back on failure.
- Search page with tag filter and "Working code only" filter.
- Bookmarks page.

**Done when**
- [x] Double clicking Like creates one like.
- [x] Search never returns drafts.
- [x] Comment text cannot run scripts.

## Phase 8: Dashboards, analytics and admin

**Backend**
- Count one view per visitor, post and day. Store a hash that changes daily, never the raw IP address.
- Save read time and furthest scroll point.
- Author analytics and admin routes.

**Frontend**
- Author dashboard: views over time, average read time, where readers stop, top posts and broken snippets.
- Admin: users, posts, comments and reports, with a confirmation for every serious action.

**Done when**
- [x] Refreshing a post many times counts one view.
- [x] Authors see only their own numbers.
- [x] Every admin route returns 403 for other roles.
- [x] An admin cannot remove the last admin.

## Phase 9: Security, caching and full testing

**Backend**
- Redis rate limits for writes, uploads, search and views.
- Cache the public post list and post pages. Clear the cache on publish, archive and new check results. The app must still work if Redis is down.
- Check for slow queries and missing indexes.
- Add error tracking without logging tokens or personal data.

**Frontend**
- Content Security Policy that still allows the Sandpack frame.
- Error pages and bundle size review.

**Tests**
- Unit: parser, slug, permissions, status rules.
- API: auth, ownership, publish transaction, verifier routes.
- End to end: signup, write, publish, run code, comment.
- Use a separate test database. Never run tests on the real one.

**Done when**
- [x] All tests pass in CI.
- [x] API line coverage is 70% or more, with permissions and verifier logic fully covered.
- [x] Too many requests return 429.
- [x] `npm audit` has no unresolved high or critical issue, or each one is explained.

## Phase 10: Launch

- Set up a real email sender for Supabase Auth and Resend. This needs a domain I own.
- Move this file to `docs/BUILD_PLAN.md`, update the path in `CLAUDE.md`, and write a public `README.md` with screenshots, live link, architecture, main decisions, setup steps and real test numbers.
- Help me publish 8 to 10 real posts that I wrote. Include at least one with broken old code to show the main feature.
- Test the full user journey on the live site, on desktop and mobile.
- Write a 90 second demo script and 3 resume bullet points. Use measured numbers only.

**Done when**
- [ ] A new visitor understands the idea within 10 seconds on the home page.
- [ ] A new developer can run the project using only the README.
- [ ] The nightly check has run on the live site for 3 days in a row.

---

## 11. Environment variables

I will fill these in myself.

**`apps/web/.env.local`**

```bash
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SENTRY_DSN=
WEB_API_SECRET=    # secret, the same value as in the API
```

**`apps/api/.env`**

```bash
NODE_ENV=
PORT=
WEB_ORIGIN=
DATABASE_URL=
DIRECT_URL=
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
VERIFIER_SECRET=
VISITOR_HASH_SECRET=
RESEND_API_KEY=
EMAIL_FROM=
REDIS_URL=
WEB_API_SECRET=
SENTRY_DSN=
```

**GitHub Actions**

```bash
API_URL=           # variable
VERIFIER_SECRET=   # secret, only for the fetch and report jobs
```

Anything starting with `NEXT_PUBLIC_` is visible to every visitor. Never put a secret there.

Ask for a value only in the phase that needs it. Redis starts in Phase 9 and Resend starts in Phase 6.