# Ideas for later

Ideas that are not in the build plan go here, so they do not slip into the current phase.

- Delete images from Supabase Storage when their post is deleted or the image is replaced. Now they stay in the bucket.
- Warn when the same draft is open in two tabs. Now the last save wins.
- Restore an old version from the history page.
- Delete old rows of CheckRun. Each can hold 10 KB of output, and readers only see the last 10.
- Send the email about broken code later when Resend was down. Now it tries 3 times and gives up.
- Find parts of words in search. Now "reac" does not find "react".
- Keep a list of what each admin did and when. Now nobody can see who archived a post or banned a user.
- Stop an author from publishing a post again after an admin archived it. Now the admin has to delete it or ban the author.
- Tell an author about a new comment, and a reader about a reply.
- Upload source maps to Sentry, so errors in the browser show our real code. It needs one more secret on Vercel.
