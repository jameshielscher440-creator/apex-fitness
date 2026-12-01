import { NextResponse } from "next/server";
import { exportTrainingBackup } from "@/app/actions";

export const dynamic = "force-dynamic";

/**
 * One-time bridge from the legacy Prisma/SQLite store into the client-first
 * training store. On Vercel (no persistent DB) this returns null and the app
 * starts from the shipped seed catalog.
 */
export async function GET() {
  try {
    const backup = await exportTrainingBackup();
    return NextResponse.json({ backup });
  } catch {
    return NextResponse.json({ backup: null });
  }
}
