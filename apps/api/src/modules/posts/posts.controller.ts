import {
  tagSchema,
  usernameSchema,
  type PublishPostInput,
  type UpdatePostInput,
} from "@devproof/shared";
import type { Request, RequestHandler } from "express";
import { z } from "zod";
import type { Profile } from "../../generated/prisma/client.js";
import { currentProfile } from "../../middleware/authenticate.js";
import { parseInput } from "../../middleware/validate.js";
import type { PostService } from "./posts.service.js";

const postListQuery = z.object({ cursor: z.uuid().optional() });
const publicListQuery = z.object({
  // "date_id", as the list returns it.
  cursor: z
    .string()
    .transform((value) => value.split("_"))
    .pipe(z.tuple([z.iso.datetime(), z.uuid()]))
    .transform(([date, id]) => ({ publishedAt: new Date(date), id }))
    .optional(),
  tag: tagSchema.optional(),
  author: usernameSchema.optional(),
});
// The largest number that fits in the database column.
const versionNumber = z.coerce.number().int().min(1).max(2_147_483_647);
const versionListQuery = z.object({ cursor: versionNumber.optional() });

/** router.param has already checked that this is a valid ID. */
export const postId = (req: Request) => String(req.params.id);

export function createPostController(posts: PostService) {
  const create: RequestHandler = async (_req, res) => {
    res.status(201).json({ post: await posts.create(currentProfile(res).id) });
  };

  const listOwn: RequestHandler = async (req, res) => {
    const { cursor } = parseInput(postListQuery, req.query);
    res.json(await posts.listOwn(currentProfile(res).id, cursor));
  };

  const getOwn: RequestHandler = async (req, res) => {
    res.json({ post: await posts.getOwn(postId(req), currentProfile(res).id) });
  };

  const update: RequestHandler = async (req, res) => {
    const input = req.body as UpdatePostInput;
    res.json({ post: await posts.update(postId(req), currentProfile(res).id, input) });
  };

  const publish: RequestHandler = async (req, res) => {
    const { changeNote } = req.body as PublishPostInput;
    res.json({ post: await posts.publish(postId(req), changeNote) });
  };

  const archive: RequestHandler = async (req, res) => {
    res.json({ post: await posts.archive(postId(req)) });
  };

  const remove: RequestHandler = async (req, res) => {
    await posts.remove(postId(req));
    res.status(204).end();
  };

  const listPublic: RequestHandler = async (req, res) => {
    res.json(await posts.listPublic(parseInput(publicListQuery, req.query)));
  };

  const getPublic: RequestHandler = async (req, res) => {
    res.json({ post: await posts.getPublic(String(req.params.slug)) });
  };

  const listVersions: RequestHandler = async (req, res) => {
    const { cursor } = parseInput(versionListQuery, req.query);
    // Visitors have no profile here.
    await posts.checkVersionAccess(postId(req), res.locals.profile as Profile | undefined);
    res.json(await posts.listVersions(postId(req), cursor));
  };

  const getVersion: RequestHandler = async (req, res) => {
    const number = parseInput(versionNumber, req.params.number);
    await posts.checkVersionAccess(postId(req), res.locals.profile as Profile | undefined);
    res.json({ version: await posts.getVersion(postId(req), number) });
  };

  return {
    create,
    listOwn,
    getOwn,
    update,
    publish,
    archive,
    remove,
    listPublic,
    getPublic,
    listVersions,
    getVersion,
  };
}
