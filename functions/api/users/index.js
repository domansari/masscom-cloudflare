import { requireAdmin, sameOrigin } from "../_admin.js";
import { passwordRecord } from "../../../lib/recovery.js";

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store" }
});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function onRequest({ request, env }) {
  try {
    if (!env.DB) return json({ error: "Database unavailable" }, 503);
    const admin = await requireAdmin(request, env);
    if (admin.error) return json({ error: admin.error }, admin.status);

    if (request.method === "GET") {
      const result = await env.DB.prepare(
        "SELECT id, email, role FROM admin_users WHERE role = 'verifier' ORDER BY lower(email)"
      ).all();
      return json({ data: result.results || [] });
    }

    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);

    const raw = await request.text();
    if (raw.length > 4096) return json({ error: "Request too large" }, 413);
    const data = JSON.parse(raw);
    const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
    const password = data?.password;
    if (!emailPattern.test(email) || email.length > 254) {
      return json({ error: "Enter a valid email address." }, 400);
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 20 || !password.trim()) {
      return json({ error: "Password must be 8–20 characters." }, 400);
    }

    const existing = await env.DB.prepare(
      "SELECT id, role FROM admin_users WHERE lower(trim(email)) = ? LIMIT 1"
    ).bind(email).first();
    if (existing && existing.role !== "disabled") {
      return json({ error: "A user with this email already exists." }, 409);
    }

    const passwordHash = "verifier-v1:" + await passwordRecord(password);
    if (existing) {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE admin_users SET password_hash = ?, role = 'verifier' WHERE id = ? AND role = 'disabled'"
        ).bind(passwordHash, existing.id),
        env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(existing.id),
        env.DB.prepare("DELETE FROM login_attempts WHERE identifier = ?").bind("email:" + email)
      ]);
      return json({ success: true, id: existing.id }, 201);
    }

    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO admin_users (id, email, password_hash, role) VALUES (?, ?, ?, 'verifier')"
    ).bind(id, email, passwordHash).run();
    return json({ success: true, id }, 201);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: "Invalid request" }, 400);
    if (/UNIQUE constraint failed/i.test(String(error?.message || ""))) {
      return json({ error: "A user with this email already exists." }, 409);
    }
    return json({ error: "Unable to manage users." }, 500);
  }
}
