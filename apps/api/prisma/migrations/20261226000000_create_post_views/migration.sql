-- CreateTable
CREATE TABLE "PostView" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "readSeconds" INTEGER NOT NULL DEFAULT 0,
    "maxScroll" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PostView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PostView_postId_visitorHash_day_key" ON "PostView"("postId", "visitorHash", "day");

-- AddForeignKey
ALTER TABLE "PostView" ADD CONSTRAINT "PostView_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row Level Security with no policies, the same as in the first migration.
ALTER TABLE "PostView" ENABLE ROW LEVEL SECURITY;
