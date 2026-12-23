import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("admin1234", 10);

  await prisma.user.upsert({
    where: { email: "admin@krikbuzz.live" },
    update: {},
    create: {
      email: "admin@krikbuzz.live",
      name: "Match Admin",
      passwordHash,
      role: "admin"
    }
  });

  await prisma.match.upsert({
    where: { id: "demo" },
    update: {},
    create: {
      id: "demo",
      title: "Mumbai Mavericks vs Bengaluru Strikers",
      teamA: "Mumbai Mavericks",
      teamB: "Bengaluru Strikers",
      status: "live",
      innings: 1,
      lastSeq: 0
    }
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });