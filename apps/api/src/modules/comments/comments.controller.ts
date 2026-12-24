import type { CreateCommentInput, UpdateCommentInput } from "@devproof/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { dateCursorSchema } from "../../lib/cursor.js";
import { currentProfile } from "../../middleware/authenticate.js";
import { parseInput } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import type { CommentService } from "./comments.service.js";

const listQuery = z.object({ cursor: dateCursorSchema.optional() });

/** In all of these, router.param has already checked that the ID is valid. */
export function createPostCommentController(posts: PostService, comments: CommentService) {
  const list: RequestHandler = async (req, res) => {
    const { cursor } = parseInput(listQuery, req.query);
    const postId = String(req.params.id);
    await posts.checkPublished(postId);
    res.json(await comments.list(postId, cursor));
  };

  const create: RequestHandler = async (req, res) => {
    const postId = String(req.params.id);
    await posts.checkPublished(postId);
    const input = req.body as CreateCommentInput;
    res.status(201).json({ comment: await comments.create(postId, currentProfile(res).id, input) });
  };

  return { list, create };
}

export function createCommentController(comments: CommentService) {
  const update: RequestHandler = async (req, res) => {
    const { body } = req.body as UpdateCommentInput;
    res.json({ comment: await comments.update(String(req.params.id), body) });
  };

  const remove: RequestHandler = async (req, res) => {
    await comments.remove(String(req.params.id));
    res.status(204).end();
  };

  return { update, remove };
}
