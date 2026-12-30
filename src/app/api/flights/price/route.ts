import { NextResponse } from "next/server";
import { verifySimulatedOfferPrice } from "@/lib/simulation/flight-search";
import type { FlightOffer } from "@/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { offer?: FlightOffer };
    if (!body.offer || !body.offer.id || !Array.isArray(body.offer.slices)) {
      return NextResponse.json(
        { error: "A valid flight offer payload is required." },
        { status: 400 }
      );
    }

    const result = verifySimulatedOfferPrice(body.offer);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Flight pricing error:", err);
    return NextResponse.json(
      { error: "Unable to confirm simulated flight fare." },
      { status: 500 }
    );
  }
}
