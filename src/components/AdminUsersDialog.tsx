import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type StaffUser = { id: string; email: string; role: "verifier" };

async function readJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Unable to complete the request.");
  return data;
}

export default function AdminUsersDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetting, setResetting] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState("");

  async function loadUsers() {
    setLoading(true);
    setError("");
    try {
      const data = await readJson(await fetch("/api/users", {
        credentials: "same-origin",
        cache: "no-store"
      }));
      setUsers(Array.isArray(data.data) ? data.data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load users.");
    } finally {
      setLoading(false);
    }
  }

  function openManager() {
    setOpen(true);
    void loadUsers();
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await readJson(await fetch("/api/users", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      }));
      setEmail("");
      setPassword("");
      await loadUsers();
      toast({ title: "Staff user created", description: "They can sign in with this email and password." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create the user.");
    } finally {
      setBusy(false);
    }
  }

  async function resetUserPassword(event: FormEvent<HTMLFormElement>, user: StaffUser) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await readJson(await fetch("/api/users/" + encodeURIComponent(user.id), {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPassword })
      }));
      setResetting(null);
      setResetPassword("");
      await loadUsers();
      toast({ title: "Password reset", description: user.email + " can now sign in with the new password." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to reset the password.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleteTarget) return;
    setBusy(true);
    setError("");
    try {
      await readJson(await fetch("/api/users/" + encodeURIComponent(deleteTarget.id), {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword })
      }));
      const removedEmail = deleteTarget.email;
      setDeleteTarget(null);
      setAdminPassword("");
      await loadUsers();
      toast({ title: "User removed", description: removedEmail + " can no longer sign in." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to remove the user.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={openManager}
        className="h-8 gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
      >
        <UserPlus className="h-4 w-4" />
        <span>Add user</span>
      </Button>

      <Dialog open={open} onOpenChange={next => { setOpen(next); if (!next) { setError(""); setResetting(null); } }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage staff users</DialogTitle>
            <DialogDescription>
              Create accounts that sign in with their own email and password. Staff can add and edit records, but only an admin can delete records.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={createUser} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="new-staff-email">User email</Label>
              <Input
                id="new-staff-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={event => setEmail(event.target.value)}
                maxLength={254}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-staff-password">Password</Label>
              <Input
                id="new-staff-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                minLength={8}
                maxLength={20}
                required
              />
              <p className="text-xs text-muted-foreground">8–20 characters</p>
            </div>
            <Button type="submit" disabled={busy || loading}>
              {busy ? "Saving…" : "Create user"}
            </Button>
          </form>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <section className="space-y-3">
            <h3 className="font-semibold">Current staff users</h3>
            {loading ? (
              <p role="status" className="text-sm text-muted-foreground">Loading users…</p>
            ) : users.length === 0 ? (
              <p className="text-sm text-muted-foreground">No staff users yet.</p>
            ) : (
              <div className="space-y-3">
                {users.map(user => (
                  <div key={user.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="break-all font-medium">{user.email}</p>
                      <p className="text-xs text-muted-foreground">Staff · email and password sign-in</p>
                    </div>
                    {resetting === user.id ? (
                      <form onSubmit={event => void resetUserPassword(event, user)} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                        <Input
                          aria-label={"New password for " + user.email}
                          type="password"
                          autoComplete="new-password"
                          placeholder="New password"
                          value={resetPassword}
                          onChange={event => setResetPassword(event.target.value)}
                          minLength={8}
                          maxLength={20}
                          required
                        />
                        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
                        <Button type="button" variant="outline" disabled={busy} onClick={() => { setResetting(null); setResetPassword(""); }}>Cancel</Button>
                      </form>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setError(""); setResetting(user.id); }}>
                          Reset password
                        </Button>
                        <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => { setError(""); setDeleteTarget(user); setAdminPassword(""); }}>
                          Delete user
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={next => { if (!next && !busy) { setDeleteTarget(null); setAdminPassword(""); setError(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete staff user?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.email} will lose access immediately. Existing student, certificate, and marksheet records keep their history. Confirm with your admin password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={deleteUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-delete-user-password">Admin password</Label>
              <Input
                id="admin-delete-user-password"
                type="password"
                autoComplete="current-password"
                value={adminPassword}
                onChange={event => setAdminPassword(event.target.value)}
                maxLength={1024}
                required
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDeleteTarget(null); setAdminPassword(""); }} disabled={busy}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={busy || !adminPassword}>{busy ? "Deleting…" : "Delete user"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
