import { randomUUID } from "node:crypto";
import {
  parseSnippets,
  type EditablePost,
  type OwnPostSummary,
  type ParsedSnippet,
  type PostCheck,
  type PostSummary,
  type PostVersion,
  type PublicPost,
  type PublicPostSummary,
  type SnippetState,
  type UpdatePostInput,
  type VersionSummary,
} from "@devproof/shared";
import {
  Prisma as PrismaErrors,
  type Profile,
  type Snippet,
} from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import type { Prisma } from "../../lib/prisma.js";
import { slugify, withRandomEnd } from "../../lib/slug.js";
import type { Storage } from "../../lib/storage.js";

const PAGE_SIZE = 20;

const summaryFields = {
  id: true,
  slug: true,
  title: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
} as const;

const brokenSnippets = { status: "BROKEN" } as const;
const ownFields = {
  ...summaryFields,
  publishedVersion: {
    select: {
      snippets: { where: brokenSnippets, select: { key: true }, orderBy: { key: "asc" } },
    },
  },
} as const;
/** Posts that readers see with a Broken badge. */
const isBroken = {
  status: "PUBLISHED",
  publishedVersion: { snippets: { some: brokenSnippets } },
} as const;

const editableFields = {
  ...summaryFields,
  excerpt: true,
  coverImageUrl: true,
  draftContent: true,
  draftTags: true,
  publishedVersion: { select: { number: true } },
} as const;

const publicFields = {
  id: true,
  slug: true,
  publishedAt: true,
  tags: { select: { tag: { select: { name: true } } }, orderBy: { tag: { name: "asc" } } },
  author: { select: { username: true, displayName: true, bio: true, avatarUrl: true } },
  publishedVersion: {
    select: {
      number: true,
      title: true,
      excerpt: true,
      coverImageUrl: true,
      content: true,
      createdAt: true,
      snippets: {
        select: { id: true, key: true, status: true, lastCheckedAt: true, checkEnabled: true },
        orderBy: { lastCheckedAt: "asc" },
      },
    },
  },
} as const;

const versionFields = { number: true, title: true, changeNote: true, createdAt: true } as const;

type SummaryRow = PrismaErrors.PostGetPayload<{ select: typeof summaryFields }>;
type OwnRow = PrismaErrors.PostGetPayload<{ select: typeof ownFields }>;
type EditableRow = PrismaErrors.PostGetPayload<{ select: typeof editableFields }>;
type PublicRow = PrismaErrors.PostGetPayload<{ select: typeof publicFields }>;
type VersionRow = PrismaErrors.PostVersionGetPayload<{ select: typeof versionFields }>;
type Transaction = PrismaErrors.TransactionClient;

const toSummary = (row: SummaryRow): PostSummary => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  status: row.status,
  publishedAt: row.publishedAt?.toISOString() ?? null,
  updatedAt: row.updatedAt.toISOString(),
});

const toOwnSummary = (row: OwnRow): OwnPostSummary => ({
  ...toSummary(row),
  // An archived post has no badge that anyone can see.
  brokenSnippets:
    row.status === "PUBLISHED" ? (row.publishedVersion?.snippets ?? []).map(({ key }) => key) : [],
});

const toEditable = (row: EditableRow): EditablePost => ({
  ...toSummary(row),
  excerpt: row.excerpt ?? "",
  coverImageUrl: row.coverImageUrl,
  draftContent: row.draftContent,
  tags: row.draftTags,
  publishedVersion: row.publishedVersion?.number ?? null,
});

const toVersionSummary = (row: VersionRow): VersionSummary => ({
  number: row.number,
  title: row.title,
  changeNote: row.changeNote,
  createdAt: row.createdAt.toISOString(),
});

interface PublicListOptions {
  tag?: string;
  author?: string;
  /** The date and ID of the last post of the page before. */
  cursor?: { publishedAt: Date; id: string };
}

/**
 * One broken snippet makes the whole post Broken. The snippets come oldest check first, so the time
 * on the badge is never newer than the check of any block with that status.
 */
function toCheck(snippets: SnippetState[]): PostCheck | null {
  const broken = snippets.filter(({ status }) => status === "BROKEN");
  const working = snippets.filter(({ status }) => status === "WORKING");
  const shown = broken[0] ?? working[0] ?? snippets[0];
  if (!shown) return null;
  return {
    status: shown.status,
    checkedAt: shown.checkedAt,
    working: working.length,
    broken: broken.length,
    total: snippets.length,
  };
}

/** At 200 words a minute, code included. */
const readingMinutes = (content: string) =>
  Math.max(1, Math.round(content.split(/\s+/).filter(Boolean).length / 200));

/** Null for a post that readers cannot see. */
function toPublic(row: PublicRow | null): PublicPost | null {
  if (!row?.publishedVersion || !row.publishedAt) return null;
  const { title, excerpt, coverImageUrl, content, number, createdAt } = row.publishedVersion;
  const snippets = row.publishedVersion.snippets.map((snippet) => ({
    id: snippet.id,
    name: snippet.key,
    status: snippet.status,
    checkedAt: snippet.lastCheckedAt?.toISOString() ?? null,
    checkEnabled: snippet.checkEnabled,
  }));
  return {
    id: row.id,
    slug: row.slug,
    title,
    excerpt,
    coverImageUrl,
    content,
    version: number,
    publishedAt: row.publishedAt.toISOString(),
    updatedAt: createdAt.toISOString(),
    tags: row.tags.map(({ tag }) => tag.name),
    author: row.author,
    readingMinutes: readingMinutes(content),
    check: toCheck(snippets),
    snippets,
  };
}

/** Only the fields that a list needs, without the content. */
function toPublicSummary(row: PublicRow): PublicPostSummary[] {
  const post = toPublic(row);
  if (!post) return [];
  return [
    {
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      tags: post.tags,
      author: post.author,
      readingMinutes: post.readingMinutes,
      check: post.check,
    },
  ];
}

const postNotFound = () => new AppError(404, "POST_NOT_FOUND", "This post does not exist.");

const isDuplicate = (error: unknown) =>
  error instanceof PrismaErrors.PrismaClientKnownRequestError && error.code === "P2002";

export function createPostService(prisma: Prisma, storage: Storage) {
  return {
    /** For the requireOwner middleware. */
    async findOwnerId(id: string): Promise<string | null> {
      const post = await prisma.post.findUnique({ where: { id }, select: { authorId: true } });
      return post?.authorId ?? null;
    },

    async create(authorId: string): Promise<EditablePost> {
      const row = await prisma.post.create({
        // The real slug comes from the title at the first publish.
        data: { authorId, slug: `draft-${randomUUID()}`, title: "", draftContent: "" },
        select: editableFields,
      });
      return toEditable(row);
    },

    /** Posts with broken code first, then the rest. Both by last edit. */
    async listOwn(authorId: string, cursor?: string) {
      const find = (where: PrismaErrors.PostWhereInput, take: number, after?: string) =>
        prisma.post.findMany({
          where: { authorId, ...where },
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          take,
          ...(after && { cursor: { id: after }, skip: 1 }),
          select: ownFields,
        });

      // The cursor is the last post of the page before. It tells in which part to go on.
      const inBrokenPart =
        !cursor || (await prisma.post.count({ where: { id: cursor, authorId, ...isBroken } })) > 0;
      // One row more than a page shows if there is a next page.
      const rows = inBrokenPart ? await find(isBroken, PAGE_SIZE + 1, cursor) : [];
      const room = PAGE_SIZE + 1 - rows.length;
      if (room > 0) {
        rows.push(...(await find({ NOT: isBroken }, room, inBrokenPart ? undefined : cursor)));
      }
      const posts = rows.slice(0, PAGE_SIZE).map(toOwnSummary);
      return { posts, nextCursor: rows.length > PAGE_SIZE ? (posts.at(-1)?.id ?? null) : null };
    },

    /** The author ID is part of the search, so another author's draft is simply not found. */
    async getOwn(id: string, authorId: string): Promise<EditablePost> {
      const row = await prisma.post.findUnique({ where: { id, authorId }, select: editableFields });
      if (!row) throw postNotFound();
      return toEditable(row);
    },

    /** Autosave. It only touches the draft, never the version readers see. */
    async update(id: string, authorId: string, input: UpdatePostInput): Promise<EditablePost> {
      if (input.coverImageUrl && !storage.isOwnImage(input.coverImageUrl, authorId)) {
        throw new AppError(400, "INVALID_COVER", "Upload the cover image here first.");
      }
      const row = await prisma.post.update({
        where: { id },
        data: {
          title: input.title,
          excerpt: input.excerpt === "" ? null : input.excerpt,
          coverImageUrl: input.coverImageUrl,
          draftContent: input.draftContent,
          draftTags: input.tags,
        },
        select: editableFields,
      });
      return toEditable(row);
    },

    async publish(id: string, changeNote?: string): Promise<EditablePost> {
      for (let attempt = 1; ; attempt++) {
        try {
          return await prisma.$transaction((tx) => publishInside(tx, id, changeNote), {
            timeout: 15_000,
          });
        } catch (error) {
          // Another post took the same slug at the same moment. The next try sees it.
          if (!isDuplicate(error) || attempt === 3) throw error;
        }
      }
    },

    /** Hides a published post. Publishing it again brings it back. */
    async archive(id: string): Promise<EditablePost> {
      await prisma.post.updateMany({
        where: { id, status: "PUBLISHED" },
        data: { status: "ARCHIVED" },
      });
      const row = await prisma.post.findUnique({ where: { id }, select: editableFields });
      if (!row) throw postNotFound();
      if (row.status !== "ARCHIVED") {
        throw new AppError(409, "NOT_PUBLISHED", "Only a published post can be archived.");
      }
      return toEditable(row);
    },

    /** Also deletes the versions and snippets, through the foreign keys. */
    async remove(id: string): Promise<void> {
      await prisma.post.deleteMany({ where: { id } });
    },

    /** Newest first. */
    async listPublic({ tag, author, cursor }: PublicListOptions) {
      const rows = await prisma.post.findMany({
        where: {
          status: "PUBLISHED",
          author: { username: author },
          ...(tag && { tags: { some: { tag: { name: tag } } } }),
          // Everything after the cursor. It works even when that post is gone in the meantime.
          ...(cursor && {
            OR: [
              { publishedAt: { lt: cursor.publishedAt } },
              { publishedAt: cursor.publishedAt, id: { lt: cursor.id } },
            ],
          }),
        },
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: PAGE_SIZE + 1,
        select: publicFields,
      });
      const page = rows.slice(0, PAGE_SIZE);
      const last = page.at(-1);
      return {
        posts: page.flatMap(toPublicSummary),
        nextCursor:
          rows.length > PAGE_SIZE && last?.publishedAt
            ? `${last.publishedAt.toISOString()}_${last.id}`
            : null,
      };
    },

    async getPublic(slug: string): Promise<PublicPost> {
      const post = toPublic(
        await prisma.post.findUnique({
          where: { slug, status: "PUBLISHED" },
          select: publicFields,
        }),
      );
      if (!post) throw postNotFound();
      return post;
    },

    /** Everyone can see the versions of a published post. Others are for the owner and admins. */
    async checkVersionAccess(id: string, viewer?: Profile): Promise<void> {
      const post = await prisma.post.findUnique({
        where: { id },
        select: { status: true, authorId: true },
      });
      const allowed =
        post?.status === "PUBLISHED" ||
        (viewer && (post?.authorId === viewer.id || viewer.role === "ADMIN"));
      // 404 and not 403, so a visitor cannot find out that the post exists.
      if (!post || !allowed) throw postNotFound();
    },

    /** Newest first. The cursor is the last version number of the page before. */
    async listVersions(postId: string, cursor?: number) {
      const rows = await prisma.postVersion.findMany({
        where: { postId, number: { lt: cursor } },
        orderBy: { number: "desc" },
        take: PAGE_SIZE + 1,
        select: versionFields,
      });
      const versions = rows.slice(0, PAGE_SIZE).map(toVersionSummary);
      return {
        versions,
        nextCursor: rows.length > PAGE_SIZE ? (versions.at(-1)?.number ?? null) : null,
      };
    },

    async getVersion(postId: string, number: number): Promise<PostVersion> {
      const row = await prisma.postVersion.findUnique({
        where: { postId_number: { postId, number } },
      });
      if (!row) throw new AppError(404, "VERSION_NOT_FOUND", "This version does not exist.");
      const { excerpt, coverImageUrl, content } = row;
      return { ...toVersionSummary(row), excerpt, coverImageUrl, content };
    },
  };
}

export type PostService = ReturnType<typeof createPostService>;

/** All steps of a publish. If one fails, the transaction undoes the others. */
async function publishInside(
  tx: Transaction,
  id: string,
  changeNote?: string,
): Promise<EditablePost> {
  // Locks the row. A second publish of the same post waits here, so it gets the next number.
  await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${id}::uuid FOR UPDATE`;
  const post = await tx.post.findUnique({
    where: { id },
    include: {
      publishedVersion: { include: { snippets: true } },
      tags: { select: { tag: { select: { name: true } } } },
    },
  });
  if (!post) throw postNotFound();

  const draft = {
    title: post.title,
    excerpt: post.excerpt,
    coverImageUrl: post.coverImageUrl,
    content: post.draftContent,
  };
  if (!draft.title) throw new AppError(400, "TITLE_MISSING", "Add a title before you publish.");
  if (!draft.content.trim()) {
    throw new AppError(400, "CONTENT_MISSING", "Write something before you publish.");
  }

  const live = post.publishedVersion;
  const liveTags = post.tags.map(({ tag }) => tag.name);
  const isUnchanged =
    live !== null &&
    post.status === "PUBLISHED" &&
    live.title === draft.title &&
    live.excerpt === draft.excerpt &&
    live.coverImageUrl === draft.coverImageUrl &&
    live.content === draft.content &&
    liveTags.toSorted().join() === post.draftTags.toSorted().join();
  // This also stops a double click from making two versions.
  if (isUnchanged) {
    throw new AppError(409, "NOTHING_CHANGED", "Readers already see this version.");
  }

  const { snippets, errors } = parseSnippets(draft.content);
  const [firstError] = errors;
  if (firstError) {
    throw new AppError(400, "INVALID_SNIPPET", `Line ${firstError.line}: ${firstError.message}`);
  }

  const latest = await tx.postVersion.aggregate({ where: { postId: id }, _max: { number: true } });
  const version = await tx.postVersion.create({
    data: {
      postId: id,
      number: (latest._max.number ?? 0) + 1,
      ...draft,
      changeNote: changeNote || null,
      snippets: {
        create: snippets.map((snippet) => ({
          key: snippet.name,
          code: snippet.code,
          packages: snippet.packages,
          expectedOutput: snippet.expectedOutput,
          checkEnabled: snippet.checkEnabled,
          ...lastCheckOf(snippet, live?.snippets ?? []),
        })),
      },
    },
  });

  await saveTags(tx, id, post.draftTags);

  const row = await tx.post.update({
    where: { id },
    data: {
      status: "PUBLISHED",
      publishedVersionId: version.id,
      // The link and the date stay the same after the first publish.
      ...(!post.publishedAt && {
        slug: await findFreeSlug(tx, draft.title),
        publishedAt: version.createdAt,
      }),
    },
    select: editableFields,
  });
  return toEditable(row);
}

/** A block that did not change keeps its badge and time. A changed block waits for a new check. */
function lastCheckOf(snippet: ParsedSnippet, before: Snippet[]) {
  const same =
    snippet.checkEnabled &&
    before.find(
      (old) =>
        old.code === snippet.code &&
        old.expectedOutput === snippet.expectedOutput &&
        old.packages.toSorted().join() === snippet.packages.toSorted().join(),
    );
  if (!same) return {};
  return { status: same.status, lastCheckedAt: same.lastCheckedAt, lastTriedAt: same.lastTriedAt };
}

async function findFreeSlug(tx: Transaction, title: string): Promise<string> {
  const slug = slugify(title, 80);
  if (!slug) return withRandomEnd("post");
  const taken = await tx.post.findUnique({ where: { slug }, select: { id: true } });
  return taken ? withRandomEnd(slug) : slug;
}

/** Makes the public tags of the post the same as its draft tags. */
async function saveTags(tx: Transaction, postId: string, names: string[]): Promise<void> {
  await tx.postTag.deleteMany({ where: { postId } });
  // Sorted, so two posts with the same new tags cannot wait for each other forever.
  // A tag name only has letters, numbers and hyphens, so it is its own slug.
  await tx.tag.createMany({
    data: names.toSorted().map((name) => ({ name, slug: name })),
    skipDuplicates: true,
  });
  const tags = await tx.tag.findMany({ where: { name: { in: names } }, select: { id: true } });
  await tx.postTag.createMany({ data: tags.map((tag) => ({ postId, tagId: tag.id })) });
}
