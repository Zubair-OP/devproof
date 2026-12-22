# Ideas for later

Ideas that are not in the build plan go here, so they do not slip into the current phase.

- **Phase 4, important:** some Markdown is very slow to render, for example 100,000 characters of `[a](`. The snippet parser is protected, but `react-markdown` is not. In the browser it only slows the author's own tab. Before posts are rendered on the server, add a limit there too, or one post can block the Next.js server.
- Delete images from Supabase Storage when their post is deleted or the image is replaced. Now they stay in the bucket.
- Warn when the same draft is open in two tabs. Now the last save wins.
- Restore an old version from the history page.
