// Guards routes behind sign-in, slides the session and reports the last opened workspace to the backend.
import { NextResponse, type NextRequest } from "next/server";

import {
  LAST_WORKSPACE_COOKIE,
  LAST_WORKSPACE_COOKIE_OPTIONS,
  PERSONAL_TOKEN_PREFIX,
  SESSION_CHECKED_COOKIE,
  SESSION_CHECKED_COOKIE_OPTIONS,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/config/session-cookie";
import { getBackendSession, type BackendSession } from "@/features/auth";
import { request as requestBackend } from "@/lib/api/http-client";

const WORKSPACE_PATH = /^\/w\/([^/]+)/;

function isLoginPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/login/");
}

async function reportLastWorkspace(request: NextRequest, response: NextResponse, token: string): Promise<NextResponse> {
  const workspaceId = WORKSPACE_PATH.exec(request.nextUrl.pathname)?.[1];
  if (workspaceId && request.cookies.get(LAST_WORKSPACE_COOKIE)?.value !== workspaceId) {
    // The backend ignores the personal workspace and workspaces the user is not a member of.
    await requestBackend("/me/last-workspace", { method: "PUT", body: { workspaceId }, token }).catch(() => undefined);
    response.cookies.set(LAST_WORKSPACE_COOKIE, workspaceId, LAST_WORKSPACE_COOKIE_OPTIONS);
  }
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const cookieToken = request.cookies.get(SESSION_COOKIE)?.value;
  // A personal access token is an MCP credential; a browser holding one in its cookie is not signed in (NFR-20).
  const token = cookieToken?.startsWith(PERSONAL_TOKEN_PREFIX) ? undefined : cookieToken;
  // Checked a few minutes ago: skip the backend round trip; the page's own calls still reject a dead session.
  if (token && !isLoginPath(pathname) && request.cookies.has(SESSION_CHECKED_COOKIE))
    return reportLastWorkspace(request, NextResponse.next(), token);
  let session: BackendSession | null;
  try {
    session = await getBackendSession(token);
  } catch {
    // An unreachable backend must not sign the user out; the page reports the outage itself.
    return NextResponse.next();
  }
  const redirectTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.url));
    if (cookieToken && !session) {
      response.cookies.delete(SESSION_COOKIE);
      response.cookies.delete(SESSION_CHECKED_COOKIE);
    }
    return response;
  };

  if (isLoginPath(pathname)) {
    if (session) return redirectTo(session.home);
    const response = NextResponse.next();
    if (cookieToken) response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  if (!session) return redirectTo(`/login?next=${encodeURIComponent(pathname + search)}`);

  const response = NextResponse.next();
  // Every check restarts the 30-day session.
  if (session.token) response.cookies.set(SESSION_COOKIE, session.token, SESSION_COOKIE_OPTIONS);
  response.cookies.set(SESSION_CHECKED_COOKIE, "1", SESSION_CHECKED_COOKIE_OPTIONS);
  return reportLastWorkspace(request, response, session.token ?? token ?? "");
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/login/:path*",
    "/join/:path*",
    {
      source: "/w/:path*",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
