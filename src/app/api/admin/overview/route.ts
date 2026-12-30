import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listAllBookings, listTrackingRecords } from "@/lib/db/repositories";
import { getSimulationSystemHealth } from "@/lib/simulation/health";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required" },
      { status: 403 }
    );
  }

  const db = getDb();
  const bookings = listAllBookings();
  const tracking = listTrackingRecords();

  const customersRow = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'CUSTOMER'")
    .get() as { cnt: number };
  const schedulesRow = db
    .prepare("SELECT COUNT(*) as cnt FROM flight_schedules WHERE active = 1")
    .get() as { cnt: number };
  const passengersRow = db
    .prepare("SELECT COUNT(*) as cnt FROM passengers")
    .get() as { cnt: number };

  const statusCounts: Record<string, number> = {
    TICKETED: 0,
    CONFIRMED: 0,
    PENDING: 0,
    CANCELLED: 0,
    REFUNDED: 0,
  };

  let totalValueUsd = 0;
  const routeMap = new Map<
    string,
    { route: string; count: number; revenue: number }
  >();

  for (const b of bookings) {
    statusCounts[b.status] = (statusCounts[b.status] ?? 0) + 1;
    if (b.status !== "CANCELLED" && b.status !== "REFUNDED") {
      totalValueUsd += b.grandTotal;
    }
    const first = b.slices[0];
    if (first) {
      const route = `${first.origin} → ${first.destination}`;
      const prev = routeMap.get(route) ?? { route, count: 0, revenue: 0 };
      prev.count += 1;
      prev.revenue += b.grandTotal;
      routeMap.set(route, prev);
    }
  }

  const topRoutes = Array.from(routeMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const trackingStatusCounts = {
    SCHEDULED: tracking.filter((t) => t.status === "SCHEDULED").length,
    BOARDING: tracking.filter((t) => t.status === "BOARDING").length,
    DEPARTED: tracking.filter((t) => t.status === "DEPARTED").length,
    IN_FLIGHT: tracking.filter((t) => t.status === "IN_FLIGHT").length,
    DELAYED: tracking.filter((t) => t.status === "DELAYED").length,
    LANDED: tracking.filter((t) => t.status === "LANDED").length,
    ARRIVED: tracking.filter((t) => t.status === "ARRIVED").length,
    CANCELLED: tracking.filter((t) => t.status === "CANCELLED").length,
  };

  return NextResponse.json({
    stats: {
      totalBookings: bookings.length,
      activeBookings:
        statusCounts.CONFIRMED + statusCounts.TICKETED + statusCounts.PENDING,
      totalRevenueUsd: Math.round(totalValueUsd),
      totalCustomers: customersRow.cnt,
      totalPassengers: passengersRow.cnt,
      activeFlightSchedules: schedulesRow.cnt,
      trackedFlightsCount: tracking.length,
      inFlightCount:
        trackingStatusCounts.IN_FLIGHT + trackingStatusCounts.DEPARTED,
      delayedOrCancelledFlights:
        trackingStatusCounts.DELAYED + trackingStatusCounts.CANCELLED,
    },
    statusCounts,
    trackingStatusCounts,
    topRoutes,
    recentBookings: bookings.slice(0, 8),
    systemHealth: getSimulationSystemHealth(),
  });
}
