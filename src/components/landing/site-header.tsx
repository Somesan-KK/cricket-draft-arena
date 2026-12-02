import { useState } from "react";
import { Menu, X } from "lucide-react";
import { scene } from "@/lib/scene-assets";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { AccountMenu } from "@/components/auth/account-menu";

const links = ["About", "Gameplay", "Leaderboard", "FAQ", "Our Story"];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-3 py-3 sm:px-5 sm:py-4">
        <a
          href="/"
          className="flex items-center gap-3"
          aria-label="The Willow Pavilion home"
        >
          <img
            src={scene.logo}
            alt="The Willow Pavilion emblem"
            className="h-12 w-12 sm:h-16 sm:w-16"
          />
        </a>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
          {links.map((link) => (
            <a
              key={link}
              href={`#${link.toLowerCase().replace(/\s+/g, "-")}`}
              className="relative text-xs font-bold uppercase tracking-[0.16em] text-forest transition-colors hover:text-forest-deep after:absolute after:-bottom-1.5 after:left-0 after:h-[2px] after:w-full after:origin-right after:scale-x-0 after:bg-forest-deep after:transition-transform after:duration-300 hover:after:origin-left hover:after:scale-x-100"
            >
              {link}
            </a>
          ))}
          <AccountMenu variant="landing" />
          <Link
            to="/hub"
            className="rounded-full bg-forest-deep px-7 py-3 text-xs font-bold uppercase tracking-[0.16em] text-cream shadow-[var(--shadow-pill)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-forest hover:shadow-[var(--shadow-pill-hover)]"
          >
            Play Now
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label="Toggle navigation"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-deep text-cream transition-transform duration-300 active:scale-95 lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div
        className={cn(
          "mx-4 origin-top overflow-hidden rounded-3xl bg-forest-deep/95 backdrop-blur transition-all duration-300 lg:hidden",
          open
            ? "max-h-96 opacity-100"
            : "pointer-events-none max-h-0 opacity-0",
        )}
      >
        <nav className="flex flex-col gap-1 p-4" aria-label="Mobile">
          {links.map((link) => (
            <a
              key={link}
              href={`#${link.toLowerCase().replace(/\s+/g, "-")}`}
              onClick={() => setOpen(false)}
              className="rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-[0.16em] text-cream/90 transition-colors hover:bg-cream/10 hover:text-cream"
            >
              {link}
            </a>
          ))}
          <Link
            to="/hub"
            onClick={() => setOpen(false)}
            className="mt-1 rounded-xl bg-cream px-4 py-3 text-center text-xs font-bold uppercase tracking-[0.16em] text-forest-deep"
          >
            Play Now
          </Link>
          <div className="pt-1 flex justify-center" onClick={() => setOpen(false)}>
            <AccountMenu variant="landing" />
          </div>
        </nav>
      </div>
    </header>
  );
}
