import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Areas that need a signed-in user. Pages still check for themselves (defense in depth),
// but a page added later is protected by default if it lives under one of these.
const PROTECTED_PREFIXES = ["/dashboard", "/landlord", "/tenant"];

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getClaims() checks the token's signature locally when the project uses asymmetric
  // JWT signing keys (no round trip to Supabase), and refreshes the session if it expired.
  // With older symmetric keys it falls back to asking Supabase, so it is safe either way.
  // Pages and server actions still call getUser() for fully verified checks.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = !!data?.claims;

  if (!isSignedIn && isProtected(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Keep any cookies the refresh just set (for example, cleared expired tokens).
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};