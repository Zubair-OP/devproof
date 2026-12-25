import { revalidateTag } from "next/cache";
import { PUBLIC_TAG } from "@/lib/public-api";
import { isFromApi } from "@/lib/website-secret";

/** The API calls this after a publish, archive, delete or new check result. */
export function POST(request: Request) {
  if (!isFromApi(request)) return new Response(null, { status: 401 });
  // "expire: 0" means that nobody gets the old page once more. An archived post must be gone.
  revalidateTag(PUBLIC_TAG, { expire: 0 });
  return new Response(null, { status: 204 });
}
