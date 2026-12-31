import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import { Workspace } from "@/lib/models";
import { slugify } from "@/lib/serializers";
import {
  ensureActiveWorkspace,
  getEffectiveMaxWorkspaces,
  serializeWorkspace,
} from "@/lib/workspaces";

export async function GET() {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { activeWorkspace, workspaces, maxWorkspaces, canCreate } =
      await ensureActiveWorkspace(user);

    return NextResponse.json({
      activeWorkspaceId: activeWorkspace._id.toString(),
      maxWorkspaces,
      count: workspaces.length,
      canCreate,
      workspaces: workspaces.map(serializeWorkspace),
    });
  } catch (err) {
    console.error("List workspaces error:", err);
    return NextResponse.json(
      { error: "Failed to load workspaces" },
      { status: 500 }
    );
  }
}

const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(80),
  description: z.string().trim().max(200).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const body = await request.json();
    const parsed = createWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { workspaces } = await ensureActiveWorkspace(user);
    const maxWorkspaces = getEffectiveMaxWorkspaces(user);

    if (maxWorkspaces !== -1 && workspaces.length >= maxWorkspaces) {
      return NextResponse.json(
        {
          error: `Workspace limit reached (${workspaces.length}/${maxWorkspaces}). Contact your Admin to increase your limit.`,
        },
        { status: 403 }
      );
    }

    const baseSlug = slugify(parsed.data.name);
    let slug = baseSlug;
    let attempt = 1;
    while (workspaces.some((w) => w.slug === slug)) {
      attempt += 1;
      slug = `${baseSlug}-${attempt}`;
    }

    const created = await Workspace.create({
      ownerId: user._id,
      organizationId: user.organizationId ?? null,
      name: parsed.data.name,
      slug,
      description: parsed.data.description || "",
      isDefault: false,
    });

    return NextResponse.json(
      { workspace: serializeWorkspace(created) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create workspace error:", err);
    return NextResponse.json(
      { error: "Failed to create workspace" },
      { status: 500 }
    );
  }
}
