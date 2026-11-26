"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

interface ManagedChannel {
  id: string;
  slug: string;
  name: string;
  category: string;
  mountPoint: string;
  streamUrl: string;
  icecastHost: string;
  icecastPort: number;
  role: string;
  storageUsedBytes: number;
}

export default function StudioPage() {
  const { user, accessToken, loading: authLoading } = useAuth();
  const [channels, setChannels] = useState<ManagedChannel[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState("Culture & Tech");
  const [newDescription, setNewDescription] = useState("");
  const [newSecretOnce, setNewSecretOnce] = useState<string | null>(null);

  const [epTitle, setEpTitle] = useState("");
  const [epDescription, setEpDescription] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadManaged = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await apiFetch<{ channels: ManagedChannel[] }>(
        "/channels/me/managed",
        { accessToken }
      );
      setChannels(res.channels);
      if (res.channels.length > 0 && !selectedSlug) {
        setSelectedSlug(res.channels[0].slug);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Chargement impossible.");
    }
  }, [accessToken, selectedSlug]);

  useEffect(() => {
    loadManaged();
  }, [loadManaged]);

  async function handleCreateChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setNewSecretOnce(null);
    try {
      const res = await apiFetch<{
        channel: ManagedChannel;
        broadcastCredentials: { streamSecretOnce: string };
      }>("/channels", {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          name: newName,
          slug: newSlug,
          category: newCategory,
          description: newDescription,
        }),
      });
      setStatusMsg(`Chaîne « ${res.channel.name} » créée avec succès.`);
      setNewSecretOnce(res.broadcastCredentials.streamSecretOnce);
      setNewName("");
      setNewSlug("");
      setNewDescription("");
      setSelectedSlug(res.channel.slug);
      await loadManaged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Création échouée.");
    }
  }

  async function handleUploadEpisode(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !selectedSlug || !audioFile) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("title", epTitle);
      formData.append("description", epDescription);
      formData.append("audio", audioFile);

      await apiFetch(`/channels/${selectedSlug}/episodes`, {
        method: "POST",
        accessToken,
        body: formData,
      });

      setStatusMsg(
        "Émission uploadée et transcodée en 64 kbps (Éco) et 128 kbps (Standard) !"
      );
      setEpTitle("");
      setEpDescription("");
      setAudioFile(null);
      await loadManaged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload échoué.");
    } finally {
      setUploading(false);
    }
  }

  if (authLoading) {
    return (
      <section>
        <h1 id="main-heading" tabIndex={-1}>Espace Chaîne</h1>
        <p className="muted">Vérification de votre session…</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="card" style={{ maxWidth: "36rem" }}>
        <div className="section-title-accent" style={{ marginBlockEnd: "0.5rem" }}>
          <span className="section-bar" aria-hidden="true" />
          <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
            Espace Chaîne eco-live
          </h1>
        </div>
        <p className="muted">
          Connectez-vous pour gérer votre webradio, publier des replays ou créer une chaîne de démonstration.
        </p>
        <Link href="/login" className="btn btn-primary">
          Se connecter
        </Link>
      </section>
    );
  }

  const activeChannel = channels.find((c) => c.slug === selectedSlug);

  return (
    <div>
      <div className="section-title-accent" style={{ marginBlockEnd: "1.25rem" }}>
        <span className="section-bar" aria-hidden="true" />
        <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
          Espace Chaîne — {user.displayName}
        </h1>
      </div>

      {statusMsg && (
        <div role="status" className="status-banner" style={{ marginBlockEnd: "1.25rem" }}>
          <strong>{statusMsg}</strong>
          {newSecretOnce && (
            <p style={{ marginBottom: 0 }}>
              Mot de passe source Icecast (affiché une seule fois) :{" "}
              <code>{newSecretOnce}</code>
            </p>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="alert-banner" role="alert" style={{ marginBlockEnd: "1.25rem" }}>
          {errorMsg}
        </div>
      )}

      <div className="grid-cards" style={{ alignItems: "start" }}>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Mes chaînes ({channels.length})</h2>
          {channels.length === 0 ? (
            <p className="muted">Vous ne gérez encore aucune chaîne.</p>
          ) : (
            <>
              <div className="field" style={{ marginBlockEnd: "1rem" }}>
                <label htmlFor="managed-select">Chaîne active</label>
                <select
                  id="managed-select"
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                >
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.slug}>
                      {ch.name} ({ch.role})
                    </option>
                  ))}
                </select>
              </div>

              {activeChannel && (
                <div style={{ fontSize: "0.95rem", display: "grid", gap: "0.5rem" }}>
                  <div>
                    <strong>Point de montage Icecast :</strong>{" "}
                    <code>{activeChannel.mountPoint}</code>
                  </div>
                  <div>
                    <strong>Serveur Mixxx / BUTT :</strong>{" "}
                    <code>
                      {activeChannel.icecastHost}:{activeChannel.icecastPort}
                    </code>
                  </div>
                  <div>
                    <strong>Stockage utilisé :</strong>{" "}
                    {(activeChannel.storageUsedBytes / (1024 * 1024)).toFixed(2)} Mo
                  </div>
                  <Link href={`/channels/${activeChannel.slug}`} className="btn btn-secondary" style={{ marginTop: "0.5rem" }}>
                    Ouvrir la page publique
                  </Link>
                </div>
              )}
            </>
          )}
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0 }}>Publier un replay audio</h2>
          {!activeChannel ? (
            <p className="muted">Créez ou sélectionnez une chaîne pour publier un replay.</p>
          ) : (
            <form onSubmit={handleUploadEpisode} className="form-stack">
              <div className="field">
                <label htmlFor="ep-title">Titre de l’émission</label>
                <input
                  id="ep-title"
                  name="title"
                  type="text"
                  required
                  minLength={2}
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="ep-desc">Description</label>
                <textarea
                  id="ep-desc"
                  name="description"
                  rows={3}
                  value={epDescription}
                  onChange={(e) => setEpDescription(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="ep-audio">Fichier audio (MP3, WAV, OGG, M4A)</label>
                <input
                  id="ep-audio"
                  name="audio"
                  type="file"
                  accept="audio/*"
                  required
                  onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={uploading}>
                {uploading ? "Transcodage 64k/128k en cours…" : "Publier le replay"}
              </button>
            </form>
          )}
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0 }}>Créer une chaîne (Dev Phase 1)</h2>
          <form onSubmit={handleCreateChannel} className="form-stack">
            <div className="field">
              <label htmlFor="ch-name">Nom de la radio</label>
              <input
                id="ch-name"
                name="name"
                type="text"
                required
                minLength={3}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ch-slug">Identifiant URL (slug)</label>
              <span id="slug-hint" className="field-hint">
                Minuscules, chiffres et tirets uniquement (ex. eco-radio).
              </span>
              <input
                id="ch-slug"
                name="slug"
                type="text"
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                aria-describedby="slug-hint"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value.toLowerCase())}
              />
            </div>

            <div className="field">
              <label htmlFor="ch-cat">Catégorie</label>
              <input
                id="ch-cat"
                name="category"
                type="text"
                required
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ch-desc">Description</label>
              <textarea
                id="ch-desc"
                name="description"
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Créer la chaîne
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
