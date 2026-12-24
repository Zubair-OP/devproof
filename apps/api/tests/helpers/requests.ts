import { randomUUID } from "node:crypto";
import type { EditablePost } from "@devproof/shared";
import type { Express } from "express";
import request from "supertest";
import { expect } from "vitest";
import type { TestUser } from "./test-app.js";

type Method = "get" | "post" | "put" | "patch" | "delete";

/** Sends requests as a user, or as a visitor when user is null, and makes posts with them. */
export function createRequests(app: Express) {
  function send(user: TestUser | null, method: Method, path: string, body?: object) {
    const req = request(app)
      [method](`/api/v1${path}`)
      .set(user?.headers ?? {});
    return body ? req.send(body) : req;
  }

  async function createDraft(author: TestUser, draft: object = {}): Promise<EditablePost> {
    const { body } = await send(author, "post", "/posts");
    const res = await send(author, "patch", `/posts/${body.post.id}`, {
      title: `Post ${randomUUID()}`,
      draftContent: "Hello",
      ...draft,
    });
    expect(res.status).toBe(200);
    return res.body.post;
  }

  async function publish(author: TestUser, draft: object = {}): Promise<EditablePost> {
    const { id } = await createDraft(author, draft);
    const res = await send(author, "post", `/posts/${id}/publish`, {});
    expect(res.status).toBe(200);
    return res.body.post;
  }

  return { send, createDraft, publish };
}
