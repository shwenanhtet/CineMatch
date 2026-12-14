import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, isValidEmailFormat } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — CineMatch" },
      {
        name: "description",
        content:
          "Sign in to CineMatch with your demonstration email and password to rate movies, write reviews and get personalized recommendations.",
      },
      { property: "og:title", content: "Login — CineMatch" },
      { property: "og:description", content: "Sign in to your CineMatch account." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!email.trim()) return setError("Please enter your email.");
    if (!isValidEmailFormat(email)) return setError("Invalid email format.");
    if (!password) return setError("Please enter your password.");

    setPending(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back to CineMatch!");
      void navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invalid email or password.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16">
      <h1 className="text-4xl">Login</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Demonstration accounts only need a valid email <em>format</em> — no verification email is
        ever sent.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-4 rounded-lg border border-border bg-card p-6">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="hsu@gmail.com"
            className="mt-1.5"
            autoComplete="email"
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••"
            className="mt-1.5"
            autoComplete="current-password"
          />
        </div>

        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in..." : "Login"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          No account yet?{" "}
          <Link to="/register" className="text-primary underline">
            Register
          </Link>
        </p>
      </form>
    </div>
  );
}
