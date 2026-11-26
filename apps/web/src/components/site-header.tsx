"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Radio, User } from "lucide-react";
import { useAuth } from "@/context/auth-context";

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const headerRef = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const [isWide, setIsWide] = useState(true);

  // Conditionally load popover polyfill only if missing (navbar guide)
  useEffect(() => {
    if (typeof HTMLElement !== "undefined" && !Object.hasOwn(HTMLElement.prototype, "popover")) {
      // Fallback handled cleanly by CSS; native Popover is Baseline 2025
    }
  }, []);

  // Measure inline row vs collapsed popover using ResizeObserver (navbar guide)
  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    if (!header || !inner || !menu) return;

    let lastHeaderWidth = header.clientWidth;

    const measure = (force = false) => {
      const currentWidth = header.clientWidth;
      if (!force && !header.classList.contains("is-wide") && currentWidth <= lastHeaderWidth) {
        return;
      }
      lastHeaderWidth = currentWidth;

      const wasOpen = menu.matches(":popover-open");
      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      menu.removeAttribute("popover");

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      setIsWide(fits);

      if (!fits) {
        header.classList.remove("is-wide");
        menu.setAttribute("popover", "auto");
        if (wasOpen && typeof menu.showPopover === "function") {
          try {
            menu.showPopover();
          } catch {
            // ignore if already open
          }
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    };

    measure(true);
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(header);
    observer.observe(menu);

    return () => observer.disconnect();
  }, [user, loading]);

  return (
    <header ref={headerRef} className={`site-header ${isWide ? "is-wide" : ""}`}>
      <div ref={innerRef} className="header-inner">
        <Link href="/" className="brand-link" aria-label="eco-live — Accueil">
          <img
            src="/brand/eco-live-logo.png"
            alt="eco-live"
            className="brand-logo-img"
            width={44}
            height={44}
          />
        </Link>

        <nav className="site-nav" aria-label="Navigation principale">
          <button
            className="menu-button"
            type="button"
            {...({
              popoverTarget: "site-menu",
              popoverTargetAction: "toggle",
            } as Record<string, string>)}
            aria-controls="site-menu"
          >
            <Menu size={18} aria-hidden="true" />
            <span>Menu</span>
          </button>

          <ul
            ref={menuRef}
            id="site-menu"
            className="site-menu"
            {...(!isWide ? { popover: "auto" } : {})}
          >
            <li>
              <Link
                href="/"
                className="nav-link"
                aria-current={pathname === "/" ? "page" : undefined}
              >
                Accueil
              </Link>
            </li>
            <li>
              <Link
                href="/#radios"
                className="nav-link"
                aria-current={pathname.startsWith("/channels") ? "page" : undefined}
              >
                Radios
              </Link>
            </li>
            <li>
              <Link href="/#replays" className="nav-link">
                Émissions &amp; Replays
              </Link>
            </li>
            <li>
              <Link
                href="/plans"
                className="nav-link"
                aria-current={pathname === "/plans" ? "page" : undefined}
              >
                Forfaits
              </Link>
            </li>
            <li>
              <Link
                href="/studio"
                className="nav-link"
                aria-current={pathname === "/studio" ? "page" : undefined}
              >
                Espace Chaîne
              </Link>
            </li>

            <li>
              <Link
                href="/channels/demo-fm"
                className="badge badge-live"
                style={{ textDecoration: "none", padding: "0.45rem 0.85rem" }}
              >
                <span className="live-dot" aria-hidden="true" />
                <Radio size={14} aria-hidden="true" />
                Live
              </Link>
            </li>

            {!loading && user ? (
              <>
                <li>
                  <span className="nav-user-pill">
                    <User size={15} aria-hidden="true" />
                    {user.displayName}
                  </span>
                </li>
                <li>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minBlockSize: 44, padding: "0.45rem 0.8rem" }}
                    onClick={() => {
                      logout().catch(() => {});
                    }}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Déconnexion
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link
                    href="/login"
                    className="nav-link"
                    aria-current={pathname === "/login" ? "page" : undefined}
                  >
                    Connexion
                  </Link>
                </li>
                <li>
                  <Link
                    href="/register"
                    className="btn btn-primary btn-pill"
                    style={{ minBlockSize: 44, padding: "0.5rem 1rem", fontSize: "0.92rem" }}
                  >
                    Créer un compte
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
