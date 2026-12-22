import { randomUUID } from "node:crypto";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, type SignedUpload } from "@devproof/shared";
import { createClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import { AppError } from "./app-error.js";

const BUCKET = "post-images";

/** Supabase checks the size and type again on upload, so a changed browser cannot skip them. */
const BUCKET_OPTIONS = {
  public: true,
  fileSizeLimit: IMAGE_MAX_BYTES,
  allowedMimeTypes: [...IMAGE_TYPES],
};

const EXTENSIONS: Record<(typeof IMAGE_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function createStorage(env: Pick<Env, "SUPABASE_URL" | "SUPABASE_SECRET_KEY">) {
  // The secret key can do everything in the Supabase project, so it stays in this file.
  const { storage } = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const bucket = storage.from(BUCKET);

  return {
    /** Lets the browser upload one image to one new path. The link works for 2 hours. */
    async signUpload(
      userId: string,
      contentType: (typeof IMAGE_TYPES)[number],
    ): Promise<SignedUpload> {
      const path = `${userId}/${randomUUID()}.${EXTENSIONS[contentType]}`;
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error) {
        throw new AppError(503, "UPLOAD_UNAVAILABLE", "Uploads do not work now. Try again soon.", {
          cause: error,
        });
      }
      return { uploadUrl: data.signedUrl, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
    },

    /** True for an image this user uploaded here. Other addresses could track our readers. */
    isOwnImage(url: string, userId: string): boolean {
      const folder = bucket.getPublicUrl(`${userId}/`).data.publicUrl;
      return url.startsWith(folder) && /^[\w-]+\.(jpg|png|webp)$/.test(url.slice(folder.length));
    },

    /** Creates the bucket, or updates its limits when it exists. Used by a setup script. */
    async setUpBucket(): Promise<void> {
      const { data } = await storage.getBucket(BUCKET);
      const { error } = data
        ? await storage.updateBucket(BUCKET, BUCKET_OPTIONS)
        : await storage.createBucket(BUCKET, BUCKET_OPTIONS);
      if (error) throw error;
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;
