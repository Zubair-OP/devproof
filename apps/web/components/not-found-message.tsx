import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function NotFoundMessage() {
  return (
    <div className="py-10 sm:py-14">
      <h1 className="text-3xl lg:text-4xl">This page does not exist</h1>
      <p className="mt-4 max-w-prose text-lg">
        The link is wrong, or the author took the post down.
      </p>
      <Link href="/" className={`${buttonVariants()} mt-6`}>
        Go to the newest posts
      </Link>
    </div>
  );
}
