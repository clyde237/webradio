"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth, type AuthUser } from "@/context/auth-context";
import { useFormValidationHelpers } from "@/lib/use-form-validation";

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [displayName, setDisplayName] = useState("");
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
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({ displayName, email, password }),
        }
      );
      setSession(res.user, res.accessToken);
      router.push("/");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Inscription impossible.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="main-heading" style={{ maxWidth: "34rem", marginInline: "auto" }}>
      <div className="section-title-accent" style={{ marginBlockEnd: "0.5rem" }}>
        <span className="section-bar" aria-hidden="true" />
        <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
          Créer un compte eco-live
        </h1>
      </div>
      <p className="muted" style={{ marginBlockEnd: "1.5rem" }}>
        Un seul compte pour écouter vos radios favorites et lancer votre propre chaîne.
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
          id="register-form"
          name="register-form"
          noValidate
          onSubmit={handleSubmit}
          className="form-stack"
        >
          <div className="field">
            <label htmlFor="full-name">Nom complet</label>
            <span id="name-hint" className="field-hint">
              Au moins 2 caractères.
            </span>
            <input
              id="full-name"
              name="displayName"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              minLength={2}
              required
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (invalidFields.displayName) syncFieldValidity(e.currentTarget);
              }}
              onBlur={(e) => syncFieldValidity(e.currentTarget, true)}
              aria-invalid={invalidFields.displayName ? "true" : "false"}
              aria-describedby={invalidFields.displayName ? "name-hint name-error" : "name-hint"}
            />
            <span id="name-error" className={`error-msg ${invalidFields.displayName ? "visible" : ""}`}>
              Veuillez saisir votre nom (2 caractères minimum).
            </span>
          </div>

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
              Entrez une adresse email valide au format vous@exemple.com.
            </span>
          </div>

          <div className="field">
            <label htmlFor="new-password">Mot de passe</label>
            <ul id="password-rules" className="field-hint" style={{ margin: "0 0 0.25rem", paddingInlineStart: "1.1rem" }}>
              <li>Au moins 8 caractères</li>
              <li>Une majuscule, une minuscule et un chiffre</li>
            </ul>
            <div className="password-wrap">
              <input
                id="new-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                enterKeyHint="done"
                minLength={8}
                pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (invalidFields.password) syncFieldValidity(e.currentTarget);
                }}
                onBlur={(e) => syncFieldValidity(e.currentTarget, true)}
                aria-invalid={invalidFields.password ? "true" : "false"}
                aria-describedby={
                  invalidFields.password
                    ? "password-rules password-error"
                    : "password-rules"
                }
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
              Le mot de passe ne respecte pas tous les critères ci-dessus.
            </span>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? "Création du compte…" : "Créer mon compte"}
          </button>
        </form>
      </div>

      <p className="muted" style={{ marginTop: "1.25rem" }}>
        Déjà inscrit ? <Link href="/login" style={{ color: "var(--red-live-ink)", fontWeight: 600 }}>Se connecter</Link>
      </p>
    </section>
  );
}
