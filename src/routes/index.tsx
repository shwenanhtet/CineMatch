import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Play, Sparkles, Star } from "lucide-react";

import { MovieCard } from "@/components/MovieCard";
import { Poster } from "@/components/Poster";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, ApiError, type Movie } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CineMatch — Discover, Rate & Review Movies" },
      {
        name: "description",
        content:
          "Browse trending and popular films, rate them from 1 to 10, write reviews and get personalized recommendations powered by your rating history.",
      },
      { property: "og:title", content: "CineMatch — Discover, Rate & Review Movies" },
      {
        property: "og:description",
        content:
          "Movie discovery, recommendation and review management system built on React, PHP and Supabase (PostgreSQL).",
      },
    ],
  }),
  component: HomePage,
});

function Section({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string | undefined;
  children: React.ReactNode;
  action?: React.ReactNode | undefined;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl text-foreground">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Grid({ movies, showScore = false }: { movies: Movie[]; showScore?: boolean | undefined }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
      {movies.map((movie) => (
        <MovieCard key={movie.movie_id} movie={movie} showScore={showScore} />
      ))}
    </div>
  );
}

function HomePage() {
  const { user } = useAuth();

  const trending = useQuery({
    queryKey: ["movies", { trending: true }],
    queryFn: () => api.listMovies({ trending: true, sort: "rating", limit: 12 }),
  });

  const popular = useQuery({
    queryKey: ["movies", { sort: "rating" }],
    queryFn: () => api.listMovies({ sort: "rating", limit: 12 }),
  });

  const newest = useQuery({
    queryKey: ["movies", { sort: "newest" }],
    queryFn: () => api.listMovies({ sort: "newest", limit: 12 }),
  });

  const recommendations = useQuery({
    queryKey: ["recommendations", 12],
    queryFn: () => api.recommendations(12),
    enabled: !!user,
  });

  const featured = popular.data?.movies?.[0];
  const genres = popular.data?.genres ?? [];

  return (
    <div>
      <section className="hero-surface border-b border-border">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <Badge className="gap-1 bg-primary/15 text-primary">
              <Sparkles className="h-3 w-3" /> Personalized movie intelligence
            </Badge>
            <h1 className="mt-4 text-5xl leading-tight sm:text-6xl">
              Find your next favourite film with{" "}
              <span className="text-gradient-gold">CineMatch</span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted-foreground">
              Rate movies from 1.0 to 10.0, write reviews, build a Watch Later list, and let the
              content-based recommendation engine learn the genres you love.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/movies">
                <Button size="lg" className="gap-2">
                  <Play className="h-4 w-4" /> Browse movies
                </Button>
              </Link>
              <Link to={user ? "/recommended" : "/register"}>
                <Button size="lg" variant="outline">
                  {user ? "My recommendations" : "Create free account"}
                </Button>
              </Link>
            </div>
          </div>

          {featured ? (
            <Link
              to="/movie/$id"
              params={{ id: String(featured.movie_id) }}
              className="card-elevated glow-gold group relative mx-auto flex w-full max-w-sm gap-4 overflow-hidden rounded-xl border border-primary/30 bg-card p-4"
            >
              <Poster
                src={featured.poster_url}
                alt={featured.title}
                className="h-44 w-28 shrink-0 rounded-md"
              />
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-widest text-primary">Featured movie</p>
                <h2 className="mt-1 truncate text-2xl">{featured.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {featured.genre} · {featured.release_year}
                </p>
                <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-primary">
                  <Star className="h-4 w-4 fill-current" />
                  {featured.average_rating.toFixed(1)}/10
                  <span className="font-normal text-muted-foreground">
                    ({featured.total_ratings} ratings)
                  </span>
                </p>
                <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{featured.plot}</p>
              </div>
            </Link>
          ) : null}
        </div>
      </section>

      <Section
        title="Featured Movies"
        subtitle="Highest rated titles in the CineMatch catalogue"
        action={
          <Link to="/movies" search={{ sort: "rating" }}>
            <Button variant="ghost" size="sm">
              View all
            </Button>
          </Link>
        }
      >
        {popular.isLoading ? (
          <LoadingState label="Loading movies..." />
        ) : popular.isError ? (
          <ErrorState
            message={
              popular.error instanceof ApiError
                ? popular.error.message
                : "Unable to load movies. Please try again."
            }
            onRetry={() => void popular.refetch()}
          />
        ) : (popular.data?.movies ?? []).length === 0 ? (
          <EmptyState title="No movies found." />
        ) : (
          <Grid movies={(popular.data?.movies ?? []).slice(0, 6)} />
        )}
      </Section>

      <Section title="Trending Movies" subtitle="Marked as trending by the CineMatch team">
        {trending.isLoading ? (
          <LoadingState label="Loading trending movies..." />
        ) : trending.isError ? (
          <ErrorState onRetry={() => void trending.refetch()} />
        ) : (trending.data?.movies ?? []).length === 0 ? (
          <EmptyState title="No trending movies right now." />
        ) : (
          <Grid movies={(trending.data?.movies ?? [])} />
        )}
      </Section>

      <Section
        title={recommendations.data?.personalized ? "Recommended For You" : "Popular Recommendations"}
        subtitle={recommendations.data?.explanation}
        action={
          <Link to="/recommended">
            <Button variant="ghost" size="sm">
              See more
            </Button>
          </Link>
        }
      >
        {recommendations.isLoading ? (
          <LoadingState label="Building recommendations..." />
        ) : recommendations.isError ? (
          <ErrorState
            message={
              recommendations.error instanceof ApiError
                ? recommendations.error.message
                : "Unable to load recommendations. Please try again."
            }
            onRetry={() => void recommendations.refetch()}
          />
        ) : (recommendations.data?.recommendations ?? []).length === 0 ? (
          <EmptyState title="No recommendations yet." description="Rate a few movies to start." />
        ) : (
          <Grid movies={(recommendations.data?.recommendations ?? []).slice(0, 6)} showScore />
        )}
      </Section>

      <Section title="Popular Movies" subtitle="Latest additions to the catalogue">
        {newest.isLoading ? (
          <LoadingState label="Loading movies..." />
        ) : newest.isError ? (
          <ErrorState onRetry={() => void newest.refetch()} />
        ) : (
          <Grid movies={(newest.data?.movies ?? []).slice(0, 6)} />
        )}
      </Section>

      <Section title="Movie Genres" subtitle="Jump straight into a genre">
        {genres.length === 0 ? (
          <EmptyState title="No genres available." />
        ) : (
          <div className="flex flex-wrap gap-3">
            {genres.map((genre) => (
              <Link key={genre} to="/movies" search={{ genre }}>
                <Button variant="secondary" className="rounded-full">
                  {genre}
                </Button>
              </Link>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
