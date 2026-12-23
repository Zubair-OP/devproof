import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostGrid } from "@/components/post/post-grid";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { pageMetadata } from "@/lib/page-metadata";
import { getPosts, getProfile } from "@/lib/public-api";
import { firstValue } from "@/lib/search-params";

type Props = PageProps<"/authors/[username]">;

async function loadPage({ params, searchParams }: Props) {
  const { username } = await params;
  const cursor = firstValue((await searchParams).cursor);
  const [profile, page] = await Promise.all([
    getProfile(username),
    getPosts({ author: username, cursor }),
  ]);
  if (!profile || !page) notFound();
  return { profile, page, cursor };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { profile, page, cursor } = await loadPage(props);
  const { username, displayName, bio } = profile;
  return pageMetadata({
    title: `${displayName} (${username})`,
    description: bio?.replace(/\s+/g, " ") || `Developer tutorials by ${displayName}.`,
    path: `/authors/${username}`,
    // An empty page is of no use in search results.
    index: !cursor && page.posts.length > 0,
  });
}

export default async function AuthorPage(props: Props) {
  const { profile, page } = await loadPage(props);

  return (
    <>
      <header className="flex items-start gap-4 py-8 lg:py-11">
        <Avatar name={profile.displayName} src={profile.avatarUrl ?? undefined} />
        <div className="min-w-0">
          <h1 className="text-3xl break-words lg:text-4xl">{profile.displayName}</h1>
          <p className="mt-1 font-mono text-sm break-words text-muted-foreground">
            {profile.username}
          </p>
          {profile.bio && (
            <p className="mt-3 max-w-prose break-words whitespace-pre-line">{profile.bio}</p>
          )}
        </div>
      </header>
      {page.posts.length > 0 ? (
        <PostGrid page={page} />
      ) : (
        <EmptyState
          title="No posts here"
          message={`${profile.displayName} has no posts to show.`}
        />
      )}
    </>
  );
}
