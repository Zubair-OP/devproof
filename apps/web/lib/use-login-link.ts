"use client";

import { usePathname } from "next/navigation";

/** The login page, which then comes back to this page. */
export const useLoginLink = () => `/login?next=${encodeURIComponent(usePathname())}`;
