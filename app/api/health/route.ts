import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";

export async function GET() {
  try {
    await connectDB();
    return NextResponse.json({ status: "ok", database: "mongodb" });
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      { status: "error", database: "disconnected" },
      { status: 500 }
    );
  }
}
