# MongoDB SaaS Schema Overview

This project uses **MongoDB** (via Mongoose) with **local email/password + JWT HTTP-only cookie authentication** and a multi-tenant **SaaS RBAC hierarchy** (`super_admin`, `admin`, `user`).

## Collections

### `users`
- `_id` (ObjectId)
- `name` (String)
- `email` (String, unique, lowercase)
- `passwordHash` (String, bcrypt, `select: false`)
- `role` (`super_admin` | `admin` | `user`)
- `plan` (`free` | `pro` | `premium`)
- `status` (`active` | `suspended`)
- `avatarUrl` (String | null)
- `organizationId` (ObjectId -> `organizations`)
- `lastLoginAt` (Date | null)
- `createdAt`, `updatedAt`

### `organizations`
- `_id` (ObjectId)
- `name` (String)
- `slug` (String, unique)
- `ownerId` (ObjectId -> `users`)
- `plan` (`free` | `pro` | `premium`)
- `status` (`active` | `suspended`)
- `maxUsers`, `maxChannels`, `maxScheduledPosts` (Number, `-1` = unlimited)
- `createdAt`, `updatedAt`

### `channeltypes` (seeded)
- `_id` (ObjectId)
- `type` (String, unique: `TWITTER`, `LINKEDIN`, `INSTAGRAM`, `THREADS`, `FACEBOOK`, `BLUESKY`, `YOUTUBE`, `TIKTOK`)
- `name`, `color`, `character_limit`
- `is_enabled` (Boolean — toggled by `super_admin`)

### `userchannels`
- `_id` (ObjectId)
- `user_id` (ObjectId -> `users`)
- `organization_id` (ObjectId -> `organizations`)
- `channel_type_id` (ObjectId -> `channeltypes`)
- `provider_account_id`, `handle`, `profile_image`, `profile_url`
- `access_token`, `refresh_token` (AES-256-GCM encrypted, `select: false`)
- `token_expires_at` (Date | null)
- `is_connected`, `is_active` (Boolean)
- Unique index on `(user_id, channel_type_id)`

### `ideagroups` (seeded)
- `_id` (ObjectId)
- `name` (`Unassigned`, `To Do`, `In Progress`, `Done`)
- `sort_order` (Number)

### `ideas`
- `_id` (ObjectId)
- `user_id` (ObjectId -> `users`)
- `organization_id` (ObjectId -> `organizations`)
- `group_id` (ObjectId -> `ideagroups`)
- `title`, `description`, `images` (`[{ key, url }]`), `sort_order`

### `scheduledposts`
- `_id` (ObjectId)
- `user_id` (ObjectId -> `users`)
- `organization_id` (ObjectId -> `organizations`)
- `user_channel_id` (ObjectId -> `userchannels`)
- `content`, `images` (`[{ key, url }]`)
- `scheduled_at` (Date)
- `status` (`queue` | `draft` | `published` | `failed`)
- `published_at`, `published_url`, `error_message`