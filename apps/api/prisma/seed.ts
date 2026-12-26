import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const MATCHES = [
  {
    id: "demo",
    title: "Mumbai Mavericks vs Bengaluru Strikers",
    teamA: "Mumbai Mavericks",
    teamB: "Bengaluru Strikers"
  },
  {
    id: "che-kol",
    title: "Chennai Kings vs Kolkata Knights",
    teamA: "Chennai Kings",
    teamB: "Kolkata Knights"
  },
  {
    id: "del-hyd",
    title: "Delhi Capitals vs Hyderabad Sunrisers",
    teamA: "Delhi Capitals",
    teamB: "Hyderabad Sunrisers"
  }
];

async function main() {
  const adminPasswordHash = await bcrypt.hash("admin1234", 10);
  const fanPasswordHash = await bcrypt.hash("fan1234", 10);

  await prisma.user.upsert({
    where: { email: "admin@krikbuzz.live" },
    update: { name: "Match Umpire" },
    create: {
      email: "admin@krikbuzz.live",
      name: "Match Umpire",
      passwordHash: adminPasswordHash,
      role: "admin"
    }
  });

  await prisma.user.upsert({
    where: { email: "fan@krikbuzz.live" },
    update: {},
    create: {
      email: "fan@krikbuzz.live",
      name: "Demo Fan",
      passwordHash: fanPasswordHash,
      role: "fan"
    }
  });

  for (const match of MATCHES) {
    await prisma.match.upsert({
      where: { id: match.id },
      update: {},
      create: {
        id: match.id,
        title: match.title,
        teamA: match.teamA,
        teamB: match.teamB,
        status: "live",
        innings: 1,
        lastSeq: 0
      }
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
