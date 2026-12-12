import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
async function main() {
  const name = process.env.ORGANIZATION_NAME || "My Organization";
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 16) throw new Error("Set ADMIN_PASSWORD to a password of at least 16 characters before seeding.");
  const org = await db.organization.upsert({
    where: { id: "default-organization" },
    update: { name },
    create: { id: "default-organization", name },
  });
  await db.user.upsert({
    where: { email },
    // Do not reset an existing administrator's password on every application boot.
    // Password changes are managed by the authenticated profile flow.
    update: {
      name: process.env.ADMIN_NAME || "Workspace Administrator",
      role: Role.ADMIN,
      active: true,
      organizationId: org.id,
    },
    create: {
      organizationId: org.id,
      name: process.env.ADMIN_NAME || "Workspace Administrator",
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: Role.ADMIN,
    },
  });
  console.log("Initial administrator is ready:", email);
}
main().finally(() => db.$disconnect());
