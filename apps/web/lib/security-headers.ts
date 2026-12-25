/** The sandbox frame, where the code of authors runs. The number is the version of Sandpack. */
const SANDBOX = "https://*.codesandbox.io";

interface Addresses {
  apiUrl?: string;
  supabaseUrl?: string;
  sentryDsn?: string;
  isDev: boolean;
}

/** CI builds without the addresses. */
const originOf = (address?: string) => (address ? new URL(address).origin : "");

/**
 * Tells the browser what a page may load. If somebody ever finds a way to put a script in a post,
 * it still cannot come from another site or send data to one.
 *
 * "unsafe-inline" stays for scripts, because Next.js starts every page with inline scripts. The
 * stricter way needs a new random number for each visit, and then no page could be cached.
 */
export function contentSecurityPolicy(addresses: Addresses): string {
  const { isDev } = addresses;
  const supabase = originOf(addresses.supabaseUrl);
  const rules: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Shiki colors the code in the editor with WebAssembly. React needs eval only on a laptop.
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", isDev ? "'unsafe-eval'" : ""],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Authors may show an image from any address in their post.
    "img-src": ["'self'", "data:", "blob:", "https:", supabase],
    "font-src": ["'self'"],
    "connect-src": [
      "'self'",
      originOf(addresses.apiUrl),
      supabase,
      originOf(addresses.sentryDsn),
      isDev ? "ws:" : "",
    ],
    "frame-src": [SANDBOX],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    // Nobody may show our pages inside their own site and trick people into clicking.
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, values]) => [name, ...values.filter(Boolean)].join(" "))
    .join("; ");
}

export const securityHeaders = (addresses: Addresses) => [
  { key: "Content-Security-Policy", value: contentSecurityPolicy(addresses) },
  // The browser must believe the type we send, and never guess that a text is a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only our domain, not which page the visitor came from.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
