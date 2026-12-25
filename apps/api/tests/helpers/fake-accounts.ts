import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

interface Account {
  id: string;
  email: string;
  password: string;
  metadata: Record<string, unknown>;
  /** The one-time token in the email link. Null after it was used. */
  linkToken: string | null;
}

type MakeToken = (options: { userId: string; metadata: Record<string, unknown> }) => string;

async function readJson(req: IncomingMessage) {
  let text = "";
  for await (const part of req) text += String(part);
  return JSON.parse(text || "{}");
}

/**
 * The part of Supabase Auth that signup and login need, for the end to end test. The real Supabase
 * client in the browser talks to it. Passwords stay in memory, so never use a real one.
 */
export function createFakeAccounts(makeToken: MakeToken) {
  const accounts: Account[] = [];

  const toUser = ({ id, email, metadata }: Account) => ({
    id,
    aud: "authenticated",
    role: "authenticated",
    email,
    app_metadata: { provider: "email" },
    user_metadata: metadata,
    identities: [{ id, user_id: id, provider: "email" }],
    created_at: new Date().toISOString(),
  });

  const toSession = (account: Account) => ({
    access_token: makeToken({ userId: account.id, metadata: account.metadata }),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: account.id,
    user: toUser(account),
  });

  /** Gives false when the address is not one of these. */
  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const { pathname, searchParams } = new URL(req.url ?? "/", "http://localhost");
    // The browser asks from another origin.
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*, authorization");
    const send = (status: number, body: object) => {
      res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
      return true;
    };
    if (req.method === "OPTIONS") return send(200, {});

    switch (`${req.method} ${pathname}`) {
      case "POST /auth/v1/signup": {
        const { email, password, data } = await readJson(req);
        const id = randomUUID();
        const account = { id, email, password, metadata: data ?? {}, linkToken: randomUUID() };
        accounts.push(account);
        return send(200, toUser(account));
      }
      // Stands in for the inbox of the user.
      case "GET /test/link-token": {
        const account = accounts.find(({ email }) => email === searchParams.get("email"));
        return send(200, { token: account?.linkToken ?? null });
      }
      case "POST /auth/v1/verify": {
        const { token_hash } = await readJson(req);
        const account = accounts.find(({ linkToken }) => linkToken && linkToken === token_hash);
        if (!account) return send(403, { code: 403, error_code: "otp_expired", msg: "Expired" });
        account.linkToken = null;
        return send(200, toSession(account));
      }
      case "POST /auth/v1/token": {
        const { email, password, refresh_token } = await readJson(req);
        const account = accounts.find((one) =>
          searchParams.get("grant_type") === "password"
            ? one.email === email && one.password === password && one.linkToken === null
            : one.id === refresh_token,
        );
        if (account) return send(200, toSession(account));
        return send(400, { code: 400, error_code: "invalid_credentials", msg: "Wrong" });
      }
      case "POST /auth/v1/logout":
        res.writeHead(204).end();
        return true;
      default:
        return false;
    }
  };
}
