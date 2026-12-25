import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const initialLevels = [
  { code: 'beginner', name: 'Beginner', sortOrder: 1 },
  { code: 'elementary', name: 'Elementary', sortOrder: 2 },
  { code: 'intermediate', name: 'Intermediate', sortOrder: 3 },
  { code: 'upper-intermediate', name: 'Upper Intermediate', sortOrder: 4 },
  { code: 'advanced', name: 'Advanced', sortOrder: 5 },
];

async function seedLevels() {
  for (const level of initialLevels) {
    await prisma.level.upsert({
      where: { code: level.code },
      update: { name: level.name, sortOrder: level.sortOrder, isActive: true },
      create: level,
    });
  }
  console.log(`Seeded ${initialLevels.length} learning levels.`);
}

seedLevels()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
