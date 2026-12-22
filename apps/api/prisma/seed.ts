import { createPrisma } from "../src/lib/prisma.js";

// Sample people for local work. They have no Supabase account, so nobody can log in as them.
const profiles = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    username: "sana-malik",
    displayName: "Sana Malik",
    bio: "Writes about small JavaScript features that replace a package.",
    role: "AUTHOR",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    username: "omar-farooq",
    displayName: "Omar Farooq",
    bio: "Builds command line tools with Node.js.",
    role: "AUTHOR",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    username: "sample-reader",
    displayName: "Sample Reader",
    bio: null,
    role: "READER",
  },
] as const;

if (process.env.NODE_ENV === "production") {
  throw new Error("Seed data is only for development.");
}

const prisma = createPrisma(process.env.DATABASE_URL ?? "");
try {
  // Upsert makes the script safe to run again.
  for (const { id, ...data } of profiles) {
    await prisma.profile.upsert({ where: { id }, create: { id, ...data }, update: data });
  }
  console.log(`Seeded ${profiles.length} profiles.`);
} finally {
  await prisma.$disconnect();
}
