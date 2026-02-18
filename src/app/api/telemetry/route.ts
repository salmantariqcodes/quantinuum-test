import { NextResponse } from "next/server";
import type { TelemetryEvent } from "@/search/types";

export const runtime = "nodejs";

const events: TelemetryEvent[] = [];

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<TelemetryEvent>;
    if (!body || (body.type !== "search_performed" && body.type !== "result_selected")) {
      return NextResponse.json({ error: "Invalid telemetry payload" }, { status: 400 });
    }

    const event = {
      ...body,
      ts: new Date().toISOString(),
    } as TelemetryEvent;
    events.push(event);

    return NextResponse.json({ ok: true, count: events.length });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ events, count: events.length });
}
