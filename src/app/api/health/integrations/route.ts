import { NextResponse } from "next/server";
import { getSimulationSystemHealth } from "@/lib/simulation/health";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(getSimulationSystemHealth());
}
