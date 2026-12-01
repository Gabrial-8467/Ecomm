
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

export async function seedUsers(prisma: PrismaClient) {
  console.log('👤 Seeding Admin Users...');

  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('Admin@12345', salt);

  // Store Admin (admin@store.com)
  const admin = await prisma.user.upsert({
    where: {
      email: 'admin@store.com',
    },
    update: {},
    create: {
      name: 'Store Administrator',
      phone: '+919876543210',
      email: 'admin@store.com',
      passwordHash: adminPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  console.log('✅ Admin user seeded successfully');

  return { admin };
}
