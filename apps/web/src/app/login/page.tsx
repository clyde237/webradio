"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth, type AuthUser } from "@/context/auth-context";
import { useFormValidationHelpers } from "@/lib/use-form-validation";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { invalidFields, liveAnnouncement, syncFieldValidity, handleInvalidForm } =
    useFormValidationHelpers();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      handleInvalidForm(form);
      return;
    }

    setSubmitting(true);
    setServerError(null);
    try {
      const res = await apiFetch<{ user: AuthUser; accessToken: string }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }
      );
      setSession(res.user, res.accessToken);
      router.push("/");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="main-heading" style={{ maxWidth: "34rem", marginInline: "auto" }}>
      <div className="section-title-accent" style={{ marginBlockEnd: "0.5rem" }}>
        <span className="section-bar" aria-hidden="true" />
        <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
          Connexion à eco-live
        </h1>
      </div>
      <p className="muted" style={{ marginBlockEnd: "1.5rem" }}>
        Retrouvez vos chaînes suivies, vos replays et votre espace créateur.
      </p>

      <div aria-live="polite" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {serverError && (
        <div className="alert-banner" role="alert" style={{ marginBlockEnd: "1.25rem" }}>
          {serverError}
        </div>
      )}

      <div className="card">
        <form
          id="login-form"
          name="login-form"
          noValidate
          onSubmit={handleSubmit}
          className="form-stack"
        >
          <div className="field">
            <label htmlFor="email">Adresse email</label>
            <span id="email-hint" className="field-hint">
              Format : vous@exemple.com
            </span>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (invalidFields.email) syncFieldValidity(e.currentTarget);
              }}
              onBlur={(e) => syncFieldValidity(e.currentTarget, true)}
              aria-invalid={invalidFields.email ? "true" : "false"}
              aria-describedby={invalidFields.email ? "email-hint email-error" : "email-hint"}
            />
            <span id="email-error" className={`error-msg ${invalidFields.email ? "visible" : ""}`}>
              Veuillez saisir une adresse email valide (ex. vous@exemple.com).
            </span>
          </div>

          <div className="field">
            <label htmlFor="current-password">Mot de passe</label>
            <div className="password-wrap">
              <input
                id="current-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (invalidFields.password) syncFieldValidity(e.currentTarget);
                }}
                onBlur={(e) => syncFieldValidity(e.currentTarget, true)}
                aria-invalid={invalidFields.password ? "true" : "false"}
                aria-describedby={invalidFields.password ? "password-error" : undefined}
              />
              <button
                type="button"
                className="btn btn-subtle"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <span id="password-error" className={`error-msg ${invalidFields.password ? "visible" : ""}`}>
              Veuillez entrer votre mot de passe.
            </span>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? "Connexion en cours…" : "Se connecter"}
          </button>
        </form>
      </div>

      <p className="muted" style={{ marginTop: "1.25rem" }}>
        Pas encore de compte ? <Link href="/register" style={{ color: "var(--red-live-ink)", fontWeight: 600 }}>Créer un compte</Link>
      </p>

      <div className="card" style={{ marginTop: "1.5rem", background: "var(--rose-soft)", borderColor: "#F9CACA" }}>
        <strong>Comptes de démonstration (Seed Phase 1)</strong>
        <ul className="muted" style={{ marginBottom: 0, paddingInlineStart: "1.2rem" }}>
          <li>Créateur : <code>creator@webradio.local</code> / <code>Creator1234!</code></li>
          <li>Auditeur : <code>listener@webradio.local</code> / <code>Listener1234!</code></li>
          <li>Super Admin : <code>admin@webradio.local</code> / <code>Admin1234!</code></li>
        </ul>
      </div>
    </section>
  );
}
