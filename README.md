# eco-live — Plateforme Webradio Multi-Chaînes (Phase 1)

Monorepo TypeScript pour une plateforme de webradio en ligne (PWA installable), diffusion continue AutoDJ/Direct (`Liquidsoap` + `Icecast2`), replays transcodés en `64 kbps` / `128 kbps` (`FFmpeg` + `RustFS/S3`), et monétisation unifiée prévue via `SasPay`.

Voir le dossier d'architecture complet dans [docs/BLUEPRINT.md](./docs/BLUEPRINT.md).

## Prérequis

- Node.js >= 22
- Docker & Docker Compose
- `ffmpeg` / `ffprobe` (pour le transcodage côté API et le seed démo)

## Démarrage rapide (Phase 1)

1. **Configurer l'environnement :**
   ```bash
   cp .env.example .env
   ```

2. **Démarrer l'infrastructure Docker (PostgreSQL, Redis, RustFS S3, Icecast2, Liquidsoap) :**
   ```bash
   npm run infra:up
   ```

3. **Installer les dépendances, compiler les packages et initialiser la base :**
   ```bash
   npm install
   npm run build --workspace=@webradio/shared
   npm run build --workspace=@webradio/database
   npm run db:push
   npm run db:seed
   ```

4. **Lancer l'API et le Frontend en développement :**
   ```bash
   npm run dev:api
   npm run dev:web
   ```

- Frontend PWA : http://localhost:3000
- API Fastify : http://localhost:4000/health
- Icecast2 : http://localhost:8000 (`/radio/demo-fm`)
- RustFS S3 Console : http://localhost:9101

## Tests

```bash
npm test
```
