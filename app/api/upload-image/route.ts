import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";

/**
 * Placeholder upload endpoint.
 * Cloud document/image storage will be connected in a future step.
 */
export async function POST(request: Request) {
  try {
    const { error } = await requireAuth();
    if (error) return error;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File must be an image" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Image storage is not configured yet. Document and media storage will be added next.",
      },
      { status: 501 }
    );
  } catch (err) {
    console.error("Error uploading image:", err);
    return NextResponse.json(
      { error: "Failed to process image upload" },
      { status: 500 }
    );
  }
}
