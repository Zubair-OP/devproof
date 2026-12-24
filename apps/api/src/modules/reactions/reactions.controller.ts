import type { RequestHandler } from "express";
import { z } from "zod";
import type { Profile } from "../../generated/prisma/client.js";
import { dateCursorSchema } from "../../lib/cursor.js";
import { currentProfile } from "../../middleware/authenticate.js";
import { parseInput } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import type { ReactionService } from "./reactions.service.js";

const listQuery = z.object({ cursor: dateCursorSchema.optional() });

export function createReactionController(posts: PostService, reactions: ReactionService) {
  const get: RequestHandler = async (req, res) => {
    const postId = String(req.params.id);
    await posts.checkPublished(postId);
    // Visitors have no profile here.
    const viewer = res.locals.profile as Profile | undefined;
    res.json({ reactions: await reactions.get(postId, viewer?.id) });
  };

  /** Runs the change and answers with the new state, so the page can show the real count. */
  const change =
    (action: (postId: string, userId: string) => Promise<void>): RequestHandler =>
    async (req, res) => {
      const postId = String(req.params.id);
      const userId = currentProfile(res).id;
      await posts.checkPublished(postId);
      await action(postId, userId);
      res.json({ reactions: await reactions.get(postId, userId) });
    };

  return {
    get,
    like: change(reactions.like),
    unlike: change(reactions.unlike),
    bookmark: change(reactions.bookmark),
    removeBookmark: change(reactions.removeBookmark),
  };
}

export function createBookmarkController(reactions: ReactionService) {
  const list: RequestHandler = async (req, res) => {
    const { cursor } = parseInput(listQuery, req.query);
    res.json(await reactions.listBookmarks(currentProfile(res).id, cursor));
  };

  return { list };
}
