# Blueprint Produit & Architecture — Plateforme Webradio Multi-Chaînes

Ce document formalise les décisions issues du brainstorming initial pour la conception d'une plateforme de webradio en ligne (PWA) combinant diffusion continue, prises d'antenne en direct, replays avec mode hors-ligne intégré, monétisation par forfaits pour les créateurs de chaînes et supervision complète par un Super Admin.

---

## 1. Synthèse des décisions validées

| Domaine | Décision retenue | Implications principales |
| :--- | :--- | :--- |
| **Format média** | Audio uniquement (webradio + replays/podcasts) | Bande passante maîtrisée, lecture fluide en arrière-plan, stockage hors-ligne léger |
| **Modèle de diffusion** | Hybride complet : Flux 24/7 (AutoDJ + Grille) + Direct live + Enregistrement auto | Orchestration Liquidsoap + Icecast2 avec bascule fluide AutoDJ ↔ Live et découpage auto des replays |
| **Client & Hors-ligne** | Site Web PWA installable (mobile & desktop) | Service Worker, Media Session API, stockage protégé in-app (OPFS / IndexedDB) |
| **Téléchargement hors-ligne** | In-app protégé (non exportable en MP3), choix Éco (64 kbps) / Standard (128 kbps), sans expiration stricte | Transcodage FFmpeg double profil, chunks protégés dans OPFS, gestion manuelle du quota local |
| **Accès Auditeurs** | Gratuit avec avantages par compte | Visiteur : direct + replays. Compte gratuit : hors-ligne, favoris, suivis, reprise de lecture, alertes |
| **Social & Engagement** | Chat en direct modérable + Likes/Commentaires sur replays + Notifications Web Push | WebSockets (Socket.io / WS natif via Redis PubSub), file d'alertes début d'émission |
| **Modèle de comptes** | Compte utilisateur unifié + Rôles + Équipe par chaîne | Un compte unique permet d'écouter et de créer/gérer une ou plusieurs chaînes (avec animateurs invités) |
| **Forfaits Chaînes** | 3 paliers (Starter / Pro / Média) en mensuel ou annuel | Limites configurables : Go de stockage, bitrate max, nb d'animateurs, auditeurs simultanés, analytics |
| **Paiements** | Agrégateur unique : **SasPay** (`saspay.me`) pour Mobile Money (MTN MoMo, Orange Money, Wave, etc.) et Cartes bancaires (Visa/Mastercard) | Une seule API REST (`Checkout Sessions` & `SoftPay`), webhooks unifiés et renouvellements par période (mensuel/annuel) avec relances auto |
| **Activation Chaîne** | Provisioning automatique dès paiement confirmé + Supervision a posteriori | Déploiement instantané du point de montage audio ; suspension possible par le Super Admin |
| **Studio Live** | Double mode : Studio Web navigateur (micro + soundboard) + Logiciels externes (Mixxx, OBS, BUTT) | Pont audio WebSocket/WebRTC → Liquidsoap Harbor + identifiants Icecast dédiés par chaîne |
| **Super Admin** | Cockpit complet (Utilisateurs/Chaînes, Kill-switch live, Forfaits dynamiques, Finances, Signalements, Logs d'audit) | Traçabilité complète des actions sensibles et contrôle temps réel des flux |
| **Stack Applicative** | Full-Stack TypeScript : Next.js (PWA) + NestJS ou Fastify (API/WS) + PostgreSQL + Redis | Typage partagé (monorepo), performance I/O, intégration WebSockets/PWA native |
| **Moteur Radio & Stockage** | Liquidsoap + Icecast2 + FFmpeg orchestrés par le Backend + Stockage S3/R2/MinIO | Contrôle fin multi-tenant, kill-switch instantané et enregistrement automatique |

---

## 2. Architecture Technique Globale

```mermaid
flowchart TB
    subgraph Client["Client Web PWA (Next.js App Router)"]
        UI["Interface Auditeur / Studio Chaîne / Super Admin"]
        Player["Lecteur Audio Persistant (Media Session API)"]
        WebStudio["Studio Web (WebAudio Mic + Soundboard)"]
        SW["Service Worker + Cache API"]
        OfflineStore["Stockage Hors-ligne Protégé (OPFS / IndexedDB)"]
    end

    subgraph Backend["Backend API & Temps Réel (NestJS / Fastify + TypeScript)"]
        API["REST / tRPC API (Auth, RBAC, Chaînes, Facturation)"]
        WS["Gateway WebSockets (Chat Live, Présence, Kill-switch)"]
        Billing["Moteur Facturation (SasPay API & Webhooks)"]
        Orchestrator["Worker Orchestrateur Audio & Jobs (BullMQ)"]
    end

    subgraph Data["Données & Cache"]
        PG[("PostgreSQL (Modèle relationnel & Audit)")]
        Redis[("Redis (Sessions, PubSub Chat, Queues)")]
        S3[("Stockage Objet S3 / Cloudflare R2 / MinIO")]
    end

    subgraph RadioEngine["Moteur Radio Dockerisé"]
        Icecast["Icecast2 (Points de montage Live par chaîne)"]
        Liquidsoap["Liquidsoap (AutoDJ, Grille horaire, Harbor Live, Dump)"]
        FFmpeg["FFmpeg (Transcodage Replays 64k/128k + Pont WebStudio)"]
    end

    UI <--> API
    UI <--> WS
    Player --> Icecast
    Player --> S3
    Player <--> OfflineStore
    SW <--> OfflineStore
    WebStudio -->|Flux audio WS/WebRTC| FFmpeg
    FFmpeg -->|Flux source| Liquidsoap

    API <--> PG
    API <--> Redis
    WS <--> Redis
    Billing <--> PG
    Orchestrator <--> Redis
    Orchestrator -->|Génère configs / contrôle| Liquidsoap
    Orchestrator -->|Transcode & upload| FFmpeg
    Liquidsoap -->|Flux continu| Icecast
    Liquidsoap -->|Enregistrement brut| FFmpeg
    FFmpeg -->|Replays 64k / 128k| S3
```

### Découpage recommandé du Monorepo
```text
webradio/
├── apps/
│   ├── web/                # Next.js (PWA, Auditeur, Studio Chaîne, Super Admin)
│   └── api/                # API Principale + WebSockets + Webhooks Paiement
├── workers/
│   └── audio-orchestrator/ # Gestion Liquidsoap/Icecast, transcodage FFmpeg, enregistrements
├── packages/
│   ├── shared-types/       # Types TypeScript, schémas de validation (Zod), constantes RBAC
│   └── database/           # Schéma Prisma/Drizzle et migrations PostgreSQL
├── infra/
│   ├── docker-compose.yml  # PostgreSQL, Redis, MinIO, Icecast2, Liquidsoap
│   └── liquidsoap/         # Templates de scripts .liq multi-chaînes
└── docs/
    └── BLUEPRINT.md
```

---

## 3. Les 3 Espaces Fonctionnels

### A. Espace Auditeur (PWA)
- **Découverte (visiteur ou connecté)** : page d'accueil avec chaînes en direct maintenant, grille des prochaines émissions, catalogue des replays par catégorie/chaîne, barre de recherche globale.
- **Lecteur audio persistant** : mini-player ancré en bas d'écran lors de la navigation, contrôles écran verrouillé via `Media Session API`, affichage de l'émission en cours, bascule fluide entre direct et replay.
- **Avantages compte auditeur (gratuit)** :
  - Abonnement aux chaînes + notifications Web Push à la prise d'antenne ou publication d'un replay.
  - Favoris et historique avec **reprise automatique au timestamp exact**.
  - **Téléchargement hors-ligne in-app** : choix de qualité (*Éco 64 kbps* ou *Standard 128 kbps*), page « Mes téléchargements » accessible même sans réseau, jauge d'espace occupé et suppression unitaire ou globale.
- **Social** : chat en direct sur chaque chaîne (avec réactions rapides) et commentaires/likes sur les replays.

### B. Espace Chaîne (Créateurs & Animateurs)
- **Création & Forfait** : sélection d'un palier (Starter / Pro / Média), choix de facturation (mensuelle/annuelle), paiement via **SasPay** (Mobile Money ou Carte bancaire) → création instantanée du flux radio et du profil public de la chaîne.
- **Médiathèque & AutoDJ** : upload de musiques, jingles et émissions pré-enregistrées (vérification du quota de stockage du forfait).
- **Grille de programmation** : calendrier hebdomadaire et créneaux ponctuels associant une émission (`show`) à une playlist ou un fichier pré-enregistré, avec gestion des conflits horaires.
- **Prise d'antenne Live (Double mode)** :
  - *Studio Web intégré* : sélection du micro, vumètre en temps réel, boutons de jingles (soundboard), bouton « Prendre l'antenne » qui interrompt proprement l'AutoDJ avec fondu enchaîné.
  - *Logiciels externes* : affichage sécurisé de l'hôte, port, point de montage et mot de passe source (révocable/régénérable à tout moment) pour Mixxx, OBS ou BUTT.
- **Replays automatiques** : option d'enregistrement automatique de chaque créneau live ou publication manuelle, édition du titre/description/pochette et mise en ligne immédiate.
- **Équipe & Modération** : invitation d'animateurs/éditeurs (selon limite du forfait) et modération en direct du chat (supprimer message, mute temporaire, ban de la chaîne).

### C. Espace Super Admin (Cockpit de supervision)
- **Tableau de bord global** : auditeurs connectés en temps réel, nombre de directs actifs, revenus (MRR / encaissements SasPay Mobile Money & Cartes par devise/portefeuille), stockage S3 consommé, alertes système.
- **Supervision des utilisateurs & chaînes** : recherche, changement de rôle, suspension/réactivation de compte, vérification (badge officiel), **Kill-switch temps réel** pour couper immédiatement l'antenne d'une chaîne en infraction.
- **Configurateur dynamique de forfaits** : création/modification des paliers (prix XAF / EUR / USD, stockage Go, bitrate max, nb d'animateurs, auditeurs max) sans redéploiement.
- **Suivi financier** : historique de toutes les transactions, gestion des remboursements ou prolongations manuelles exceptionnelles (gestes commerciaux).
- **Modération & Traçabilité** : file de traitement des signalements (émissions, messages chat, commentaires) et **journal d'audit immuable** enregistrant toute action sensible (`qui`, `action`, `cible`, `avant`, `après`, `date`).

---

## 4. Modèle de Données (PostgreSQL)

```mermaid
erDiagram
    users ||--o{ channels : "owns"
    users ||--o{ channel_members : "participates"
    channels ||--o{ channel_members : "has"
    plans ||--o{ subscriptions : "defines"
    channels ||--o{ subscriptions : "has"
    subscriptions ||--o{ payment_transactions : "paid_by"

    channels ||--o{ shows : "produces"
    channels ||--o{ audio_assets : "stores"
    shows ||--o{ schedule_slots : "scheduled_in"
    shows ||--o{ episodes : "publishes"
    channels ||--o{ episodes : "hosts"

    users ||--o{ follows : "follows"
    channels ||--o{ follows : "followed_by"
    users ||--o{ playback_progress : "tracks"
    episodes ||--o{ playback_progress : "tracked_in"
    users ||--o{ offline_downloads : "caches"
    episodes ||--o{ offline_downloads : "cached_as"

    users ||--o{ chat_messages : "writes"
    channels ||--o{ chat_messages : "receives"
    users ||--o{ episode_comments : "posts"
    episodes ||--o{ episode_comments : "has"
    users ||--o{ audit_logs : "performs"
```

### Tables principales (résumé des champs clés)
- **`users`** : `id`, `email`, `password_hash`, `display_name`, `avatar_url`, `global_role` (`user` | `super_admin`), `status` (`active` | `suspended`), `created_at`.
- **`plans`** : `id`, `slug` (`starter` | `pro` | `media`), `name`, `price_monthly_xaf`, `price_yearly_xaf`, `price_monthly_eur`, `price_yearly_eur`, `storage_limit_mb`, `max_bitrate_kbps`, `max_team_members`, `max_concurrent_listeners`, `analytics_level`, `is_active`.
- **`channels`** : `id`, `owner_id`, `slug`, `name`, `description`, `logo_url`, `cover_url`, `category`, `mount_point`, `stream_secret_hash`, `status` (`pending_payment` | `active` | `grace_period` | `suspended`), `is_live_now`, `auto_record_live`, `storage_used_mb`.
- **`channel_members`** : `id`, `channel_id`, `user_id`, `role` (`owner` | `host` | `editor`), `invited_at`, `accepted_at`.
- **`subscriptions`** : `id`, `channel_id`, `plan_id`, `billing_cycle` (`monthly` | `yearly`), `provider` (`saspay`), `last_checkout_session_id`, `status` (`active` | `past_due` | `canceled` | `expired`), `current_period_start`, `current_period_end`, `grace_until`.
- **`payment_transactions`** : `id`, `subscription_id`, `channel_id`, `provider` (`saspay`), `payment_method` (`mobile_money` | `card`), `saspay_tx_ref`, `saspay_session_id`, `amount`, `currency`, `status` (`pending` | `succeeded` | `failed` | `refunded`), `raw_webhook_payload`, `created_at`.
- **`shows`** : `id`, `channel_id`, `title`, `description`, `cover_url`, `category`, `is_active`.
- **`schedule_slots`** : `id`, `channel_id`, `show_id`, `asset_id` (nullable si live), `slot_type` (`live` | `prerecorded` | `playlist`), `recurrence_rule` (règle RRULE ou jour/heure), `start_at`, `end_at`.
- **`audio_assets`** : `id`, `channel_id`, `uploaded_by`, `title`, `s3_key`, `duration_sec`, `size_bytes`, `asset_type` (`music` | `jingle` | `show_audio`).
- **`episodes`** (Replays) : `id`, `channel_id`, `show_id`, `title`, `description`, `cover_url`, `source_type` (`live_recording` | `upload`), `s3_key_64k`, `s3_key_128k`, `size_64k_bytes`, `size_128k_bytes`, `duration_sec`, `status` (`processing` | `published` | `hidden`), `published_at`.
- **`follows` / `favorites` / `playback_progress` / `offline_downloads`** : suivi auditeur, reprise de lecture (`position_sec`), suivi des téléchargements hors-ligne synchronisés.
- **`chat_messages` / `episode_comments` / `reports` / `audit_logs`** : modération, signalements (`target_type`, `target_id`, `reason`, `status`) et journal immuable (`actor_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `ip_address`, `created_at`).

---

## 5. Flux Techniques Critiques

### Flux 1 — Diffusion Hybride, Live & Enregistrement Replay
1. **AutoDJ 24/7** : Le worker génère dynamiquement la configuration Liquidsoap de la chaîne à partir de `schedule_slots` et `audio_assets`. Liquidsoap lit les fichiers depuis le cache local / S3 et pousse le flux vers `Icecast2` (`/radio/<slug>`).
2. **Prise d'antenne Live** :
   - *Via Studio Web* : le navigateur capture le micro + soundboard via `WebAudio API` (`AudioContext` + `MediaRecorder` / AudioWorklet PCM/Opus) et envoie les paquets au backend via WebSocket sécurisé par JWT ; `FFmpeg` transcode en flux source vers le port Harbor de `Liquidsoap`.
   - *Via Mixxx / OBS / BUTT* : le logiciel se connecte directement au point d'entrée Harbor/Icecast avec le `mount_point` + `stream_secret`.
   - Dès qu'une source live est active, Liquidsoap applique un fondu enchaîné (crossfade) et bascule de l'AutoDJ vers le direct.
3. **Enregistrement & Replay automatique** : Liquidsoap écrit la session live dans un fichier temporaire (`.ogg` ou `.mp3`). À la fin du direct, un job BullMQ lance **FFmpeg** pour normaliser l'audio (EBU R128), générer deux fichiers optimisés (`64 kbps` AAC/MP3 Éco et `128 kbps` Standard), les uploader vers S3/R2 et passer l'épisode en statut `published` (tout en envoyant une notification Web Push aux abonnés).

### Flux 2 — Mode Hors-Ligne PWA (« à la YouTube »)
1. L'utilisateur connecté clique sur **Télécharger hors-ligne** et choisit *Éco (64 kbps)* ou *Standard (128 kbps)*.
2. L'application demande la persistance du stockage navigateur (`navigator.storage.persist()`).
3. Le client télécharge les segments chiffrés ou le flux binaire depuis une URL signée S3 de courte durée, les chiffre côté client avec une clé dérivée stockée localement (Web Crypto `AES-GCM`), puis les écrit dans **OPFS** (Origin Private File System, avec fallback **IndexedDB** pour compatibilité maximale).
4. Les métadonnées (titre, chaîne, pochette mise en cache par le Service Worker, durée, clé locale) sont stockées en IndexedDB.
5. **Hors connexion** : le Service Worker sert l'interface applicative (App Shell) ; la page « Hors-ligne » lit les octets depuis OPFS/IndexedDB, les déchiffre en mémoire via `Blob URL` ou `MediaSource` et alimente le lecteur. Aucun fichier `.mp3` brut n'est exposé dans le dossier Téléchargements du téléphone/PC.
6. **Reprise & Synchro** : la progression de lecture hors-ligne est mise en file d'attente locale et synchronisée via API dès le retour d'internet.

### Flux 3 — Facturation Unifiée via SasPay (`saspay.me`)
- **Un seul point d'intégration (Mobile Money + Cartes Visa/Mastercard)** :
  - *Environnements* : Sandbox (`https://sandbox-api.saspay.me/api/v1`, clé `sk_test_...`) en développement, Production (`https://api.saspay.me/api/v1`, clé `sk_live_...`) via Bearer token (`PAYIN`).
  - *Parcours de paiement* : création d'une session hébergée (`POST /api/v1/checkout-sessions/`) redirigeant vers SasPay (qui gère cartes Visa/Mastercard et Mobile Money avec OTP/USSD selon le pays), ou initiation directe Mobile Money via SoftPay (`POST /api/v1/payments/softpay/`) si besoin d'une UI intégrée.
  - *Confirmation asynchrone* : réception des webhooks SasPay (`transaction.created`, `transaction.success`, `transaction.failed`) avec vérification de statut (`GET /api/v1/checkout-sessions/{id}/status/`) et mise à jour idempotente de `payment_transactions` et `current_period_end`.
- **Job quotidien de cycle de vie (renouvellement prépayé unifié)** :
  - `J-7`, `J-3`, `J-1` avant expiration : envoi d'email / notification in-app / push de rappel avec lien de renouvellement en 1 clic (nouvelle session SasPay).
  - À expiration : passage en `grace_period` (ex: 3 jours) où le direct reste actif avec bannière d'alerte dans le Studio.
  - Fin de grâce : passage en `suspended` (arrêt du flux Liquidsoap, replays conservés mais non modifiables jusqu'à régularisation).

### Flux 4 — Kill-Switch Super Admin
1. Depuis le Cockpit Super Admin, le modérateur clique sur **Couper l'antenne / Suspendre la chaîne**.
2. L'API passe la chaîne en `suspended`, journalise l'action dans `audit_logs`, émet un ordre vers `audio-orchestrator` qui déconnecte immédiatement la source Harbor/Icecast et coupe le processus Liquidsoap de la chaîne.
3. Simultanément, un événement WebSocket avertit l'animateur dans son Studio et affiche un message neutre côté auditeurs.

---

## 6. Points d'attention Sécurité & Robustesse

- **Isolation des flux & secrets** : mots de passe de diffusion hashés en base, jamais exposés publiquement ; rotation possible en 1 clic par le propriétaire de la chaîne.
- **Validation stricte des webhooks** : vérification systématique de la signature des webhooks SasPay + double vérification optionnelle via `GET /api/v1/checkout-sessions/{id}/status/` et idempotence sur `saspay_tx_ref` unique pour éviter le double crédit.
- **Quotas & Coûts** : vérification côté backend avant tout upload audio (`storage_used_mb + file_size <= plan.storage_limit_mb`) et rate-limiting sur le chat live, l'authentification et les téléchargements.
- **Protection des contenus** : URLs S3 signées à durée limitée pour l'écoute/téléchargement ; en-têtes CORS restreints à l'origine de la plateforme.

---

## 7. Roadmap d'Implémentation par Phases

### Phase 1 — Fondations & Cœur Radio (MVP technique)
- Initialisation du monorepo (`apps/web`, `apps/api`, `workers/audio-orchestrator`, `packages/database`).
- Infrastructure Docker locale : PostgreSQL, Redis, MinIO (S3 local), Icecast2, Liquidsoap.
- Authentification unifiée (JWT + Refresh tokens) & RBAC (`user`, `super_admin`).
- Création manuelle/test d'une chaîne, diffusion AutoDJ simple + lecteur persistant auditeur + écoute de replays uploadés.

### Phase 2 — Grille, Studio Web & Hors-Ligne PWA
- Planificateur de grille horaire (`schedule_slots`) + bascule automatique AutoDJ ↔ Live (Mixxx/OBS).
- Studio Web navigateur (capture micro + soundboard jingles).
- Enregistrement automatique des directs + pipeline FFmpeg (`64 kbps` Éco / `128 kbps` Standard).
- PWA complète : Service Worker, téléchargement hors-ligne chiffré dans OPFS/IndexedDB, choix de qualité, reprise de lecture.

### Phase 3 — Monétisation, Équipe & Social
- Plans dynamiques en base + intégration unique SasPay (Checkout Sessions / SoftPay) + webhooks idempotents + job de rappels/grâce.
- Gestion d'équipe multi-animateurs par chaîne (`channel_members`) et application stricte des quotas par forfait.
- Chat en direct modérable (WebSockets + Redis), likes/commentaires replays et notifications Web Push.

### Phase 4 — Cockpit Super Admin & Production
- Interface Super Admin complète : KPIs, configurateur dynamique de forfaits, suivi revenus, modération des signalements, kill-switch live, journal d'audit complet.
- Tests d'intégration (facturation, RBAC, quotas) et tests E2E Playwright (parcours auditeur hors-ligne, prise d'antenne, admin).
- Durcissement sécurité, observabilité (logs structurés, métriques flux) et déploiement production.
