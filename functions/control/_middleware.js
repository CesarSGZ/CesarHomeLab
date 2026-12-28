import { currentSession, gameAllowed } from "../_lib/auth.js";
import { json } from "../_lib/http.js";

const PUBLIC_PATHS = new Set([
  "/control/login",
  "/control/login.html",
  // Shared presentation only: needed before sign-in, colours and type.
  "/control/mission-tokens.css",
  "/control/flight-login.css",
  "/control/login.js",
  "/control/api/auth/login",
  // The home-screen icon: the phone reads them without the session cookie.
  "/control/manifest.webmanifest",
  // The Tareas app: its manifest and offline worker are read before (or without) a session.
  "/control/tareas/manifest.webmanifest",
  "/control/tareas/sw.js",
]);

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const isApi = url.pathname.startsWith("/control/api/");
  const isPublic = PUBLIC_PATHS.has(url.pathname);
  const inviteCode = /^[A-Z2-9]{6}$/.test(url.searchParams.get('room') || '') ? url.searchParams.get('room') : '';
  const inviteQuery = inviteCode ? `?room=${inviteCode}` : '';
  const session = await currentSession(context.request, context.env);

  context.data.session = session;
  context.data.user = session?.user || null;

  if (isPublic) {
    if (
      session &&
      !session.user.mustChangePassword &&
      (url.pathname === "/control/login" || url.pathname === "/control/login.html")
    ) {
      return Response.redirect(`${url.origin}/control/${inviteQuery}${inviteCode ? '#doors' : ''}`, 302);
    }
    return context.next();
  }

  if (!session) {
    if (isApi) {
      return json({ ok: false, error: "not_authenticated" }, { status: 401 });
    }
    // The Tareas and Training apps come back to themselves after signing in.
    const app = /^\/control\/(tareas|entreno)(\/|$)/.exec(url.pathname)?.[1];
    const appQuery = app ? `?app=${app}` : inviteQuery;
    return Response.redirect(`${url.origin}/control/login${appQuery}`, 302);
  }

  if (
    session.user.mustChangePassword &&
    !url.pathname.startsWith("/control/api/auth/") &&
    url.pathname !== "/control/api/session"
  ) {
    if (isApi) {
      return json({ ok: false, error: "password_change_required" }, { status: 403 });
    }
    return Response.redirect(`${url.origin}/control/login?change=required${inviteCode ? `&room=${inviteCode}` : ''}`, 302);
  }

  if (!gameAllowed(url.pathname, session.user)) return json({ ok: false, error: "Acceso no autorizado." }, { status: 403 });

  return context.next();
}
