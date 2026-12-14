import { Link } from "@tanstack/react-router";
import { Clapperboard } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="gold-surface flex h-8 w-8 items-center justify-center rounded-md">
              <Clapperboard className="h-4 w-4" />
            </span>
            <span className="font-display text-xl">
              <span className="text-gradient-gold">CINE</span>MATCH
            </span>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Movie discovery, recommendation and review management information system.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Browse</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/movies" className="hover:text-primary">
                All movies
              </Link>
            </li>
            <li>
              <Link to="/genres" className="hover:text-primary">
                Genres
              </Link>
            </li>
            <li>
              <Link to="/recommended" className="hover:text-primary">
                Recommended
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/login" className="hover:text-primary">
                Login
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-primary">
                Register
              </Link>
            </li>
            <li>
              <Link to="/watchlist" className="hover:text-primary">
                Watch Later
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Stack</h3>
          <p className="mt-3 text-sm text-muted-foreground">
            React + TypeScript frontend, PHP 8 REST API with PDO, backed by Supabase
            (PostgreSQL).
          </p>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} CineMatch — Business Information Systems project.
      </div>
    </footer>
  );
}
