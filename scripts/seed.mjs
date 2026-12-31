import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || undefined;

if (!MONGODB_URI) {
  console.error("Error: MONGODB_URI environment variable is required.");
  process.exit(1);
}

const DEFAULT_CHANNEL_TYPES = [
  { type: "TWITTER", name: "Twitter / X", color: "#000000", character_limit: 280 },
  { type: "LINKEDIN", name: "LinkedIn", color: "#2867b2", character_limit: 3000 },
  { type: "INSTAGRAM", name: "Instagram", color: "#E4405F", character_limit: 2200 },
  { type: "THREADS", name: "Threads", color: "#000000", character_limit: 500 },
  { type: "FACEBOOK", name: "Facebook", color: "#1877F2", character_limit: 63206 },
  { type: "BLUESKY", name: "Bluesky", color: "#1285fe", character_limit: 300 },
  { type: "YOUTUBE", name: "YouTube", color: "#FF0000", character_limit: 100 },
  { type: "TIKTOK", name: "Tiktok", color: "#000000", character_limit: 100 },
];

const DEFAULT_IDEA_GROUPS = [
  { name: "Unassigned", sort_order: 0 },
  { name: "To Do", sort_order: 1 },
  { name: "In Progress", sort_order: 2 },
  { name: "Done", sort_order: 3 },
];

async function run() {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });
  const db = mongoose.connection.db;

  for (const ct of DEFAULT_CHANNEL_TYPES) {
    await db.collection("channeltypes").updateOne(
      { type: ct.type },
      {
        $setOnInsert: {
          ...ct,
          is_enabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
  }
  console.log(`Seeded ${DEFAULT_CHANNEL_TYPES.length} channel types.`);

  for (const group of DEFAULT_IDEA_GROUPS) {
    await db.collection("ideagroups").updateOne(
      { name: group.name },
      {
        $setOnInsert: {
          ...group,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
  }
  console.log(`Seeded ${DEFAULT_IDEA_GROUPS.length} idea groups.`);

  const adminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const adminUsername = process.env.SUPER_ADMIN_USERNAME?.trim().toLowerCase();
  const adminPassword = process.env.SUPER_ADMIN_PASSWORD;
  const adminName = process.env.SUPER_ADMIN_NAME?.trim() || "Super Admin";

  if (adminEmail && adminPassword) {
    const existing = await db.collection("users").findOne({
      $or: [
        { email: adminEmail },
        ...(adminUsername ? [{ username: adminUsername }] : []),
      ],
    });
    if (!existing) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      const userInsert = await db.collection("users").insertOne({
        name: adminName,
        ...(adminUsername ? { username: adminUsername } : {}),
        email: adminEmail,
        passwordHash,
        role: "super_admin",
        plan: "premium",
        status: "active",
        avatarUrl: null,
        organizationId: null,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const orgInsert = await db.collection("organizations").insertOne({
        name: "Platform Headquarters",
        slug: `platform-hq-${userInsert.insertedId.toString().slice(-6)}`,
        ownerId: userInsert.insertedId,
        plan: "premium",
        status: "active",
        maxUsers: -1,
        maxChannels: -1,
        maxScheduledPosts: -1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await db
        .collection("users")
        .updateOne(
          { _id: userInsert.insertedId },
          { $set: { organizationId: orgInsert.insertedId } }
        );
      console.log(`Created initial super_admin user: ${adminEmail}`);
    } else {
      console.log(`Super admin user already exists: ${adminEmail}`);
    }
  } else {
    console.log(
      "Skipping super_admin seed (set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to create one)."
    );
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
