import { getAuth, isNeonAuthConfigured } from "@/lib/auth/server";
import { NextResponse } from "next/server";

function makeHandler(method) {
  return async function routeHandler(request, context) {
    if (!isNeonAuthConfigured()) {
      return NextResponse.json(
        {
          error:
            "Neon Auth is not configured. Add NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET to .env.local.",
        },
        { status: 503 }
      );
    }
    const handlers = getAuth().handler();
    return handlers[method](request, context);
  };
}

export const GET = makeHandler("GET");
export const POST = makeHandler("POST");
export const PUT = makeHandler("PUT");
export const PATCH = makeHandler("PATCH");
export const DELETE = makeHandler("DELETE");
