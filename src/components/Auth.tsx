import { useState } from "react";
import { Wallet } from "lucide-react";
import { db, configured } from "../api";
import { message } from "../utils";
export function Auth({
  error,
  setError,
}: {
  error: string;
  setError: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [recovery, setRecovery] = useState(location.pathname === "/recover"),
    [reset, setReset] = useState(false),
    [info, setInfo] = useState("");
  return (
    <div className="auth">
      <div className="card">
        <div className="brand-icon">
          <Wallet />
        </div>
        <p className="eyebrow">PERSONAL LEDGER</p>
        <h1>
          {recovery
            ? "Set a new password"
            : reset
              ? "Recover access"
              : "Welcome back"}
        </h1>
        {!navigator.onLine&&<p role="status">You're offline. Connect to sign in and synchronize your ledger.</p>}
        <p className="muted">
          Your private space for a clearer financial life.
        </p>
        {!configured ? (
          <p>
            Copy .env.example to .env.local and configure your Supabase public
            URL and key. Follow README.md to provision your owner account.
          </p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const f = new FormData(e.currentTarget);
              try {
                if (recovery) {
                  const { error } = await db.auth.updateUser({
                    password: String(f.get("password")),
                  });
                  if (error) throw error;
                  window.location.assign("/");
                } else if (reset) {
                  const { error } = await db.auth.resetPasswordForEmail(
                    String(f.get("email")),
                    { redirectTo: location.origin + "/recover" },
                  );
                  if (error) throw error;
                  setInfo(
                    "If the address is eligible, a recovery email has been requested.",
                  );
                } else {
                  const { error } = await db.auth.signInWithPassword({
                    email: String(f.get("email")),
                    password: String(f.get("password")),
                  });
                  if (error) throw error;
                }
              } catch (e) {
                setError(message(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {!recovery && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                />
              </label>
            )}
            {(!reset || recovery) && (
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete={recovery ? "new-password" : "current-password"}
                  required
                />
              </label>
            )}
            {error && (
              <p role="alert" className="negative">
                {error}
              </p>
            )}
            {info && <p role="status">{info}</p>}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : recovery
                  ? "Update password"
                  : reset
                    ? "Send recovery link"
                    : "Sign in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setReset(!reset);
                setRecovery(false);
              }}
            >
              {reset ? "Back to sign in" : "Forgot password?"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
