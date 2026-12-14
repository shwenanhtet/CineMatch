import { Link } from "@tanstack/react-router";
import { Star, TrendingUp } from "lucide-react";

import { Poster } from "@/components/Poster";
import { Badge } from "@/components/ui/badge";
import type { Movie } from "@/lib/api";
import { cn } from "@/lib/utils";

export function MovieCard({
  movie,
  showScore = false,
  className,
}: {
  movie: Movie;
  showScore?: boolean | undefined;
  className?: string | undefined;
}) {
  return (
    <Link
      to="/movie/$id"
      params={{ id: String(movie.movie_id) }}
      className={cn(
        "group card-elevated block overflow-hidden rounded-lg border border-border bg-card transition-transform duration-200 hover:-translate-y-1 hover:border-primary/60",
        className,
      )}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden">
        <Poster
          src={movie.poster_url}
          alt={`${movie.title} poster`}
          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
        />
        {movie.trending ? (
          <Badge className="absolute left-2 top-2 gap-1 bg-accent text-accent-foreground">
            <TrendingUp className="h-3 w-3" /> Trending
          </Badge>
        ) : null}
        <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-background/85 px-2 py-1 text-xs font-semibold text-primary backdrop-blur">
          <Star className="h-3 w-3 fill-current" />
          {movie.average_rating > 0 ? movie.average_rating.toFixed(1) : "—"}
        </div>
      </div>
      <div className="space-y-1 p-3">
        <h3 className="truncate text-lg font-semibold leading-tight text-card-foreground">
          {movie.title}
        </h3>
        <p className="truncate text-xs text-muted-foreground">
          {movie.genre} · {movie.release_year}
        </p>
        {showScore && typeof movie.recommendation_score === "number" ? (
          <p className="pt-1 text-xs font-medium text-primary">
            Match score {movie.recommendation_score.toFixed(1)}
          </p>
        ) : null}
        {showScore && movie.reason ? (
          <p className="text-xs leading-snug text-muted-foreground">{movie.reason}</p>
        ) : null}
      </div>
    </Link>
  );
}
