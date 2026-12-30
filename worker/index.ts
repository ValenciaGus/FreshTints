import { createHash } from "node:crypto";
import handler from "vinext/server/fetch-handler";
import theme from "../app/theme.js?raw";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { pagePolicy, secure } from "../lib/security";

// Every page has this script in its head, so it is allowed by its exact content.
const themeHash = createHash("sha256").update(theme).digest("base64");

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const respond = (req: Request) => runWithConnectorBinding(binding, () => handler.fetch(req, env, ctx));
    // The live preview needs scripts that this policy blocks, so it covers the built site only.
    if (import.meta.env.DEV) return respond(request);
    const policy = pagePolicy(crypto.randomUUID(), themeHash);
    const inner = new Request(request);
    // The framework reads the one-time code from here and adds it to its own scripts.
    inner.headers.set("Content-Security-Policy", policy);
    return secure(await respond(inner), policy, new URL(request.url).origin);
  },
};

export default worker;
