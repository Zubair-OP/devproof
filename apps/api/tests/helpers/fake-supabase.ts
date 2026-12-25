import { generateKeyPairSync, randomUUID, sign, type KeyObject } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createFakeAccounts } from "./fake-accounts.js";

const KEY_ID = "test-key";
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const newKeys = () => generateKeyPairSync("ec", { namedCurve: "P-256" });

interface TokenOptions {
  userId?: string;
  metadata?: Record<string, unknown>;
  expiresIn?: number;
  role?: string;
  keyId?: string;
  key?: KeyObject;
}

const USER_PATH = "/auth/v1/admin/users/";
const SIGN_PATH = "/storage/v1/object/upload/sign/";

/**
 * Serves public keys like Supabase Auth and signs tokens with the matching private key.
 * It also signs upload links like Supabase Storage, but only for the secret key.
 * Every user has an email address, which also only the secret key can read.
 * The real Supabase client runs against it, so the tests need no Supabase project.
 */
export async function startFakeSupabase({ port = 0, withAccounts = false } = {}) {
  const keys = newKeys();
  const jwk = { ...keys.publicKey.export({ format: "jwk" }), kid: KEY_ID, alg: "ES256" };

  const handleAccounts = withAccounts ? createFakeAccounts(token) : null;

  const server = createServer(async (req, res) => {
    if (await handleAccounts?.(req, res)) return;
    if (req.url?.startsWith(SIGN_PATH) && req.headers.apikey === "sb_secret_test") {
      const path = req.url.slice(SIGN_PATH.length);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ url: `/object/upload/sign/${path}?token=test-token` }));
      return;
    }
    if (req.url?.startsWith(USER_PATH) && req.headers.apikey === "sb_secret_test") {
      const id = req.url.slice(USER_PATH.length);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id, email: `${id}@devproof.test` }));
      return;
    }
    const isKeys = req.url?.endsWith("/.well-known/jwks.json");
    res.writeHead(isKeys ? 200 : 403, { "Content-Type": "application/json" });
    res.end(JSON.stringify(isKeys ? { keys: [jwk] } : { code: 403, error_code: "bad_jwt" }));
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;

  function token(options: TokenOptions = {}): string {
    const header = { alg: "ES256", typ: "JWT", kid: options.keyId ?? KEY_ID };
    const payload = {
      sub: options.userId ?? randomUUID(),
      role: options.role ?? "authenticated",
      exp: Math.floor(Date.now() / 1000) + (options.expiresIn ?? 3600),
      user_metadata: options.metadata ?? {},
    };
    const content = `${encode(header)}.${encode(payload)}`;
    const signature = sign("sha256", Buffer.from(content), {
      key: options.key ?? keys.privateKey,
      dsaEncoding: "ieee-p1363",
    });
    return `${content}.${signature.toString("base64url")}`;
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    token,
    otherKey: newKeys().privateKey,
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
