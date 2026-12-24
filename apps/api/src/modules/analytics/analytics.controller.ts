import { analyticsQuerySchema, type RecordViewInput } from "@devproof/shared";
import type { RequestHandler } from "express";
import { currentProfile } from "../../middleware/authenticate.js";
import { parseInput } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import type { AnalyticsService } from "./analytics.service.js";
import { visitorIp } from "./visitor-hash.js";

export function createViewController(posts: PostService, analytics: AnalyticsService) {
  const record: RequestHandler = async (req, res) => {
    const postId = String(req.params.id);
    await posts.checkPublished(postId);
    const visitor = { ip: visitorIp(req), userAgent: req.get("user-agent") ?? "" };
    await analytics.recordView(postId, visitor, req.body as RecordViewInput);
    res.status(204).end();
  };

  return { record };
}

export function createAnalyticsController(analytics: AnalyticsService) {
  const get: RequestHandler = async (req, res) => {
    const { days } = parseInput(analyticsQuerySchema, req.query);
    // The ID comes from the login and never from the request, so nobody can ask for another author.
    res.json({ analytics: await analytics.getForAuthor(currentProfile(res).id, days) });
  };

  return { get };
}
