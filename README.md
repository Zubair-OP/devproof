# DevProof

Coding tutorials get old. A package changes, the code breaks, and neither the reader nor the author finds out.

DevProof is a blogging platform for developers that finds out. Readers run the code inside the post, and every night the platform runs it again with the newest package versions. Each example shows if it still works. When working code breaks, the author gets an email.

**Live site:** https://devproof.devzubair.me (the API sleeps on a free host, so the first visit can take up to a minute)

![Home page with a Working badge and a Broken badge on the posts](docs/images/home.png)

![A post with old uuid code. The badge says Broken, and the details show the versions and the error](docs/images/broken-post.png)

The posts in the pictures are samples. The error is real: old tutorials import `uuid` in a way that version 14 does not have.

## What it does

- **Runnable code.** Mark a JavaScript block with `run`. Readers edit and run it in the page, and the author's text never changes.
- **A check every night.** Each example gets a badge: Working, Broken or Not checked. Details show the Node.js version, the package versions, the error and the last 10 checks.
- **Writing.** Markdown editor with live preview, autosave, image upload and a history of published versions.
- **Community.** Search, tags, comments, likes, bookmarks and reports.
- **Dashboards.** Authors see views and where readers stop. Admins handle users, posts and reports.

![The editor: Markdown on the left, the finished post on the right](docs/images/editor.png)

This is how an author writes a runnable example:

````markdown
```js run name=make-id packages=uuid
import { v4 } from "uuid";

console.log(v4().length);
```
````

## How it works

```mermaid
flowchart LR
  B[Browser] --> W[Next.js on Vercel]
  B --> A[Express API on Render]
  B --> S[Supabase Auth]
  W --> A
  A --> D[(PostgreSQL)]
  A --> R[(Redis)]
  A --> E[Resend emails]
  subgraph G[GitHub Actions, every night]
    F[fetch] --> X[run in Docker, no secrets] --> P[report]
  end
  A --> F
  P --> A
```

| Part          | Tools                                                                    |
| ------------- | ------------------------------------------------------------------------ |
| Web           | Next.js 16, React 19, Tailwind CSS, TanStack Query, CodeMirror, Sandpack |
| API           | Node.js 26, Express 5, Prisma 7, Zod                                     |
| Data          | Supabase PostgreSQL, Auth and Storage, Upstash Redis                     |
| Nightly check | GitHub Actions, Docker                                                   |
| Tests         | Vitest, Supertest, Playwright                                            |

## Main decisions

**Code from strangers never runs on our servers.** In the browser it runs in a frame on another domain. At night it runs on a GitHub machine, in a new container for each example: no network, no root, read-only files, 256 MB of memory and 10 seconds.

**Three jobs instead of one.** The job that runs the code has no secret. Even if code breaks out of its container, there is nothing to steal. The jobs before and after it hold the secret, but they never run that code.

**Our own problems never turn a badge red.** An example must fail twice in the same run to be Broken. When npm, Docker or the network fails, the old badge stays.

**Published versions never change.** Readers and the nightly check see the version that was published, not the draft that the author is editing.

**One place for permissions.** Supabase says who somebody is. Only the Express API decides what they may do.

**Redis can go down.** Then posts come from the database, and each server counts the rate limits in its own memory.

## Tested

| What                                                                       | Result            |
| -------------------------------------------------------------------------- | ----------------- |
| Unit and API tests                                                         | 601 pass          |
| API line coverage                                                          | 98%               |
| Permissions, login check, rate limits and verifier module                  | 100% of lines     |
| Playwright in a real browser: signup, write, publish, run code, comment    | 4 tests           |
| `npm audit`                                                                | 0 vulnerabilities |
| Admin comment list, 200,000 comments in a test database, after a new index | 209 ms to 14 ms   |

Another 14 sandbox tests need Docker and 2 cache tests need Redis, so they run on GitHub. The sandbox tests show that an endless loop stops after 10 seconds, and that code in the container reaches no network and no secret.

**Known limits:** only JavaScript, and runnable code was tested in Chromium only. On the live site, the emails about broken code reach only the owner until the email domain is set up. GitHub can start the nightly check late, so every badge shows the real time of its last check.

## Run it on your computer

You need [Node.js 26](https://nodejs.org) and Git.

```bash
git clone https://github.com/Zubair-OP/devproof.git
cd devproof
npm ci
```

### See it work without any account

This starts a new, empty PostgreSQL, a fake login server, the API and the website, and then uses the site in a real browser:

```bash
npm run build:shared
npm run generate -w @devproof/api
cd apps/web
npx playwright install chromium
npm run test:e2e -- --headed
```

Back in the main folder, `npm test` runs the other tests. They need no account either.

### Start the site for development

Login needs a free [Supabase](https://supabase.com) project of your own.

1. Copy the example files:

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

2. Fill in these values. Everything else can stay empty.

   | File                  | Name                                                                | Where to find it                                  |
   | --------------------- | ------------------------------------------------------------------- | ------------------------------------------------- |
   | `apps/api/.env`       | `DATABASE_URL`                                                      | Supabase, Connect, Transaction pooler (port 6543) |
   | `apps/api/.env`       | `DIRECT_URL`                                                        | Supabase, Connect, Session pooler (port 5432)     |
   | both files            | `SUPABASE_URL`, in the web file `NEXT_PUBLIC_SUPABASE_URL`          | Supabase, Project Settings                        |
   | both files            | `SUPABASE_PUBLISHABLE_KEY`, in the web file with `NEXT_PUBLIC_` too | Supabase, Project Settings, API Keys              |
   | `apps/api/.env`       | `SUPABASE_SECRET_KEY`                                               | Supabase, Project Settings, API Keys              |
   | `apps/web/.env.local` | `NEXT_PUBLIC_SITE_URL`                                              | `http://localhost:3000`                           |
   | `apps/web/.env.local` | `NEXT_PUBLIC_API_URL`                                               | `http://localhost:4000`                           |

3. In Supabase, open Authentication:
   - URL Configuration: set the Site URL to `http://localhost:3000`, and add `http://localhost:3000/auth/callback**` to the redirect URLs.
   - Email Templates: the link of "Confirm signup" must be `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, and the link of "Reset password" the same with `type=recovery`.

4. Create the tables and the image storage, then start everything:

   ```bash
   npm run generate -w @devproof/api
   npm run db:migrate -w @devproof/api
   npm run setup-storage -w @devproof/api
   npm run dev
   ```

The website is on http://localhost:3000 and the API on http://localhost:4000/api/v1/health.

To become the first admin, log in once and run `npm run make-admin -w @devproof/api -- your-username`.

### Checks

`npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. GitHub runs the same ones for every pull request.

## Find your way in the code

| Folder               | What is inside                                        |
| -------------------- | ----------------------------------------------------- |
| `apps/web`           | The website                                           |
| `apps/api`           | The API. One folder per feature in `src/modules`      |
| `apps/verifier`      | The nightly check. Start with `src/sandbox.ts`        |
| `packages/shared`    | Types, input rules and the reader for runnable blocks |
| `docs/BUILD_PLAN.md` | The full plan, phase by phase                         |
| `docs/learn`         | Notes about every phase, in Hinglish                  |
