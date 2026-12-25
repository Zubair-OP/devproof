-- The admin lists show the newest rows first. Measured with 20,000 posts and 200,000 comments:
-- posts went from 74 to 9 ms, comments from 209 to 14 ms. No other list needed a new index.
CREATE INDEX "Post_createdAt_idx" ON "Post"("createdAt");
CREATE INDEX "Comment_createdAt_idx" ON "Comment"("createdAt");
