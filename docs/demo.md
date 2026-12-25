# Demo, resume points and post ideas

## Before you record

- The live site needs at least one post with a Working badge and one with a Broken badge.
- Open the site two minutes earlier. The API sleeps on a free host, and the first visit wakes it up.
- Log in first, so no password is in the video.

## 90 second demo script

| Time       | Show                                             | Say                                                                                                                                                |
| ---------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00, 0:12 | Home page                                        | "Coding tutorials get old. A package changes, the code breaks, and nobody finds out. DevProof is a blogging platform that finds out."              |
| 0:12, 0:30 | Open a Working post, change one value, press Run | "Readers run and edit the code inside the post. It runs in a separate frame on another domain, so it cannot reach the reader's login."             |
| 0:30, 0:50 | Open the Broken post, open Check details         | "Every night the code runs again with the newest packages. This example is broken. Here are the versions, the error and the last checks."          |
| 0:50, 1:08 | The Verify snippets workflow on GitHub           | "Three jobs do this. The middle one runs code from strangers in Docker with no network, and it has no secrets. The other two never run that code." |
| 1:08, 1:20 | Editor with preview                              | "Authors write Markdown and mark a block as runnable. When working code breaks, they get an email."                                                |
| 1:20, 1:30 | GitHub page of the project                       | "It is built with Next.js, Express, PostgreSQL and Redis. The API tests cover 98 percent of the lines."                                            |

## Resume points

- Built a blogging platform (Next.js, Express, PostgreSQL, Redis) that runs the code in its tutorials every night against the newest npm packages and marks each example as Working or Broken.
- Designed a three-job pipeline on GitHub Actions that runs untrusted code in Docker with no network, no root user, 256 MB of memory and a 10 second limit, and gives that job no secrets.
- Reached 98% line coverage on the API with 357 automated tests, and cut an admin query from 209 ms to 14 ms on a test database with 200,000 comments.

Be ready to explain each number. The query time was measured on a laptop, not on the live site.

## Post ideas

The posts must be in your own words. These ideas come with code that was tried on 25 December 2026 with Node.js 26.13.

| Idea                                 | Packages     | What happened                                                            |
| ------------------------------------ | ------------ | ------------------------------------------------------------------------ |
| Old uuid code and how to fix it      | uuid         | `import uuid from "uuid"` breaks. `import { v4 } from "uuid"` works      |
| Dates that stopped working           | date-fns     | The format `YYYY-MM-DD` breaks. `yyyy-MM-dd` works                       |
| Markdown to HTML                     | marked       | `import marked from "marked"` breaks. `import { marked }` works          |
| Why a named import from lodash fails | lodash       | `import { chunk } from "lodash"` breaks. `import _ from "lodash"` works  |
| Group a list without a package       | none         | `Object.groupBy` works                                                   |
| Run promises two at a time           | p-limit      | `pLimit(2)` works                                                        |
| Old nanoid code                      | nanoid       | `import nanoid from "nanoid"` breaks. Find and test the new way          |
| Old commander code                   | commander    | `import program from "commander"` breaks. Find and test the new way      |
| Old query-string code                | query-string | `import { parse } from "query-string"` breaks. Find and test the new way |

A post with old code should say so in the text, so nobody copies it by mistake. Put the old way and the new way in two blocks. Then the post shows one Broken and one Working badge.

Code that never worked on DevProof sends no email. The email comes only when a Working example breaks.
