import { requireAdmin, sameOrigin } from "../_admin.js";
import { confirmDeletePassword } from "../_delete-password.js";
import { passwordRecord } from "../../../lib/recovery.js";

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store" }
});

export async function onRequest({ request, env, params }) {
  try {
    if (!env.DB) return json({ error: "Database unavailable" }, 503);
    const admin = await requireAdmin(request, env);
    if (admin.error) return json({ error: admin.error }, admin.status);
    if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);

    const id = typeof params?.id === "string" ? params.id : "";
    if (!id || id.length > 128) return json({ error: "Invalid user ID" }, 400);

    if (request.method === "PATCH") {
      const raw = await request.text();
      if (raw.length > 4096) return json({ error: "Request too large" }, 413);
      const data = JSON.parse(raw);
      const password = data?.password;
      if (typeof password !== "string" || password.length < 8 || password.length > 20 || !password.trim()) {
        return json({ error: "Password must be 8–20 characters." }, 400);
      }
      const target = await env.DB.prepare(
        "SELECT id, email FROM admin_users WHERE id = ? AND role = 'verifier' LIMIT 1"
      ).bind(id).first();
      if (!target) return json({ error: "User not found." }, 404);

      const passwordHash = "verifier-v1:" + await passwordRecord(password);
      const [updated] = await env.DB.batch([
        env.DB.prepare(
          "UPDATE admin_users SET password_hash = ? WHERE id = ? AND role = 'verifier'"
        ).bind(passwordHash, id),
        env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id),
        env.DB.prepare("DELETE FROM login_attempts WHERE identifier = ?").bind("email:" + target.email)
      ]);
      return updated.meta.changes
        ? json({ success: true })
        : json({ error: "User not found." }, 404);
    }

    if (request.method === "DELETE") {
      const target = await env.DB.prepare(
        "SELECT id, email FROM admin_users WHERE id = ? AND role = 'verifier' LIMIT 1"
      ).bind(id).first();
      if (!target) return json({ error: "User not found." }, 404);

      const passwordError = await confirmDeletePassword(request, env, admin);
      if (passwordError) return passwordError;

      const [disabled] = await env.DB.batch([
        env.DB.prepare(
          "UPDATE admin_users SET role = 'disabled' WHERE id = ? AND role = 'verifier'"
        ).bind(id),
        env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id),
        env.DB.prepare("DELETE FROM login_attempts WHERE identifier = ?").bind("email:" + target.email)
      ]);
      return disabled.meta.changes
        ? json({ success: true })
        : json({ error: "User not found." }, 404);
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: "Invalid request" }, 400);
    return json({ error: "Unable to manage this user." }, 500);
  }
}
