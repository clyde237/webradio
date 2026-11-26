import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <img
            src="/brand/eco-live-logo.png"
            alt="eco-live"
            width={48}
            height={48}
            style={{ blockSize: "2.8rem", inlineSize: "auto" }}
          />
          <p className="caption" style={{ margin: "0.5rem 0 0", maxInlineSize: "34ch" }}>
            La webradio numérique centrée sur le direct, la qualité d’écoute et le lien avec la communauté.
          </p>
        </div>

        <nav aria-label="Navigation pied de page" className="footer-nav">
          <div>
            <h2 className="footer-heading">Écouter</h2>
            <ul className="footer-links">
              <li><Link href="/direct">Écouter le direct</Link></li>
              <li><Link href="/emissions">Grille des émissions</Link></li>
              <li><Link href="/replays">Catalogue des replays</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="footer-heading">La radio</h2>
            <ul className="footer-links">
              <li><Link href="/a-propos">À propos d’eco-live</Link></li>
              <li><Link href="/login">Connexion auditeur</Link></li>
              <li><Link href="/register">Créer un compte</Link></li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="footer-bottom">
        <span className="caption">© {new Date().getFullYear()} eco-live — Tous droits réservés.</span>
        <span className="caption">Audio continu 24/7 · Replays 128 kbps &amp; Éco 64 kbps</span>
      </div>
    </footer>
  );
}
