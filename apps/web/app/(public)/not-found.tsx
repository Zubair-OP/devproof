import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";

export const metadata: Metadata = { title: "Page not found" };

/** For posts, tags and authors that do not exist. The layout of this folder adds the header. */
export default NotFoundMessage;
