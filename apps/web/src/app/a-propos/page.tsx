import Link from "next/link";
import { Headphones, Radio, Smartphone, Users } from "lucide-react";

export default function AboutPage() {
  return (
    <div>
      <section style={{ marginBlockEnd: "2.5rem" }} aria-labelledby="main-heading">
        <div className="section-title-accent" style={{ marginBlockEnd: "0.6rem" }}>
          <span className="section-bar" aria-hidden="true" />
          <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
            À propos d’eco-live
          </h1>
        </div>
        <p className="muted" style={{ maxInlineSize: "52rem", fontSize: "1.08rem" }}>
          <strong>eco-live</strong> est une plateforme de radio numérique moderne, centrée sur l’audio en direct, l’accessibilité, une écoute fluide sur mobile comme sur ordinateur et une communauté connectée.
        </p>
      </section>

      <div className="grid-cards-2col" style={{ marginBlockEnd: "2.5rem" }}>
        <article className="card">
          <Radio size={26} color="#F11717" aria-hidden="true" style={{ marginBlockEnd: "0.6rem" }} />
          <h3>Direct continu 24/7</h3>
          <p className="muted" style={{ margin: 0 }}>
            Suivez nos animateurs en direct et profitez d’une programmation musicale et culturelle continue sans interruption.
          </p>
        </article>

        <article className="card">
          <Headphones size={26} color="#F11717" aria-hidden="true" style={{ marginBlockEnd: "0.6rem" }} />
          <h3>Replays Standard &amp; Éco</h3>
          <p className="muted" style={{ margin: 0 }}>
            Chaque émission passée est réencodée en deux profils : <strong>128 kbps</strong> (Standard) et <strong>64 kbps</strong> (Éco) pour économiser votre bande passante.
          </p>
        </article>

        <article className="card">
          <Smartphone size={26} color="#F11717" aria-hidden="true" style={{ marginBlockEnd: "0.6rem" }} />
          <h3>Installable en PWA</h3>
          <p className="muted" style={{ margin: 0 }}>
            Ajoutez eco-live à votre écran d’accueil sur Android, iOS ou ordinateur pour accéder au direct et à vos émissions en un geste.
          </p>
        </article>

        <article className="card">
          <Users size={26} color="#F11717" aria-hidden="true" style={{ marginBlockEnd: "0.6rem" }} />
          <h3>Communauté engagée</h3>
          <p className="muted" style={{ margin: 0 }}>
            Créez un compte gratuit pour suivre la radio, reprendre vos replays exactement là où vous vous êtes arrêté et interagir avec les émissions.
          </p>
        </article>
      </div>

      <section className="promo-band" aria-label="Commencer l'écoute">
        <div>
          <h2 style={{ margin: "0 0 0.35rem" }}>Prêt à écouter eco-live ?</h2>
          <p className="muted" style={{ margin: 0 }}>
            Rejoignez le flux en direct ou explorez les archives des émissions précédentes.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link href="/direct" className="btn btn-primary">
            Écouter le direct
          </Link>
          <Link href="/replays" className="btn btn-secondary">
            Voir les replays
          </Link>
        </div>
      </section>
    </div>
  );
}
