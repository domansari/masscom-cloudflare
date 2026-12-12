import AdminRecovery from "./AdminRecovery";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type LoginMethod = "password" | "whatsapp";

export default function Auth() {
  const [method, setMethod] = useState<LoginMethod>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [recoveryPurpose, setRecoveryPurpose] = useState<"login" | "reset">("login");

  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signIn(email, password);
      if (result.error) {
        toast({
          title: "Authentication failed",
          description: result.error.message,
          variant: "destructive"
        });
        return;
      }
      navigate("/");
    } catch (error) {
      toast({
        title: "Authentication failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-black/40 px-4 py-8 sm:py-12">
      <Card className="w-full max-w-md bg-white/10 backdrop-blur-lg border-white/20">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-white">Staff Login</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 mb-6">
            <Button
              type="button"
              variant={method === "password" ? "default" : "outline"}
              onClick={() => setMethod("password")}
            >
              Password
            </Button>
            <Button
              type="button"
              variant={method === "whatsapp" ? "default" : "outline"}
              onClick={() => {
                setRecoveryPurpose("login");
                setMethod("whatsapp");
              }}
            >
              WhatsApp code
            </Button>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-white">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            {method === "password" ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-white">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Please wait..." : "Sign In"}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  className="w-full text-white"
                  onClick={() => {
                    setRecoveryPurpose("reset");
                    setMethod("whatsapp");
                  }}
                >
                  Forgot password?
                </Button>
              </form>
            ) : (
              <AdminRecovery key={recoveryPurpose} email={email} initialPurpose={recoveryPurpose} />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
