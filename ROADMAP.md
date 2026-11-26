Phase 1 — Fondations & Cœur Radio (MVP technique)
Initialisation du monorepo (apps/web, apps/api, workers/audio-orchestrator, packages/database).
Infrastructure Docker locale : PostgreSQL, Redis, MinIO (S3 local), Icecast2, Liquidsoap.
Authentification unifiée (JWT + Refresh tokens) & RBAC (user, super_admin).
Création manuelle/test d'une chaîne, diffusion AutoDJ simple + lecteur persistant auditeur + écoute de replays uploadés.
Phase 2 — Grille, Studio Web & Hors-Ligne PWA
Planificateur de grille horaire (schedule_slots) + bascule automatique AutoDJ ↔ Live (Mixxx/OBS).
Studio Web navigateur (capture micro + soundboard jingles).
Enregistrement automatique des directs + pipeline FFmpeg (64 kbps Éco / 128 kbps Standard).
PWA complète : Service Worker, téléchargement hors-ligne chiffré dans OPFS/IndexedDB, choix de qualité, reprise de lecture.
Phase 3 — Monétisation, Équipe & Social
Plans dynamiques en base + intégration unique SasPay (Checkout Sessions / SoftPay) + webhooks idempotents + job de rappels/grâce.
Gestion d'équipe multi-animateurs par chaîne (channel_members) et application stricte des quotas par forfait.
Chat en direct modérable (WebSockets + Redis), likes/commentaires replays et notifications Web Push.
Phase 4 — Cockpit Super Admin & Production
Interface Super Admin complète : KPIs, configurateur dynamique de forfaits, suivi revenus, modération des signalements, kill-switch live, journal d'audit complet.
Tests d'intégration (facturation, RBAC, quotas) et tests E2E Playwright (parcours auditeur hors-ligne, prise d'antenne, admin).
Durcissement sécurité, observabilité (logs structurés, métriques flux) et déploiement production.
