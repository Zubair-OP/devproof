import { createPrisma } from "../src/lib/prisma.js";

/**
 * Creates the first admin. Later admins are made by an existing admin.
 * Usage: npm run make-admin -w @devproof/api -- <username>
 */
const username = process.argv[2];
if (!username) {
  console.error("Usage: npm run make-admin -w @devproof/api -- <username>");
  process.exit(1);
}

const prisma = createPrisma(process.env.DATABASE_URL ?? "");
try {
  const admins = await prisma.profile.count({ where: { role: "ADMIN" } });
  if (admins > 0) {
    throw new Error("An admin already exists. Ask that admin to change the role.");
  }
  const { count } = await prisma.profile.updateMany({
    where: { username, isBanned: false },
    data: { role: "ADMIN" },
  });
  if (count === 0) {
    throw new Error(`No active profile has the username "${username}". Log in once first.`);
  }
  console.log(`${username} is now an admin.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
