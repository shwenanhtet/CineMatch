import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { MovieCard } from "@/components/MovieCard";
import { Pagination } from "@/components/Pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiError, type MovieListFilters } from "@/lib/api";

type MoviesSearch = {
  search?: string | undefined;
  genre?: string | undefined;
  year?: string | undefined;
  sort?: MovieListFilters["sort"] | undefined;
  trending?: boolean | undefined;
  page?: number | undefined;
};

const SORTS = [
  { value: "rating", label: "Highest rating" },
  { value: "title", label: "Title (A–Z)" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
] as const;

const PER_PAGE = 12;

export const Route = createFileRoute("/movies")({
  validateSearch: (search: Record<string, unknown>): MoviesSearch => ({
    search: typeof search["search"] === "string" ? search["search"] : undefined,
    genre: typeof search["genre"] === "string" ? search["genre"] : undefined,
    year: search["year"] != null ? String(search["year"]) : undefined,
    sort: SORTS.some((s) => s.value === search["sort"])
      ? (search["sort"] as MovieListFilters["sort"])
      : undefined,
    trending: search["trending"] === true || search["trending"] === "true" ? true : undefined,
    page: typeof search["page"] === "number" ? search["page"] :
          typeof search["page"] === "string" ? parseInt(search["page"], 10) || undefined : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Browse Movies — CineMatch" },
      {
        name: "description",
        content:
          "Search the CineMatch catalogue by title, director or cast, filter by genre and release year, and sort by rating or release date.",
      },
      { property: "og:title", content: "Browse Movies — CineMatch" },
      {
        property: "og:description",
        content: "Search, filter and sort every movie stored in the CineMatch Supabase database.",
      },
    ],
  }),
  component: MoviesPage,
});

function MoviesPage() {
  const params = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [term, setTerm] = useState(params.search ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync input with URL when URL changes externally (e.g. back/forward)
  useEffect(() => {
    setTerm(params.search ?? "");
  }, [params.search]);

  const currentPage = params.page ?? 1;

  const query = useQuery({
    queryKey: ["movies", params],
    queryFn: () =>
      api.listMovies({
        search: params.search,
        genre: params.genre,
        year: params.year,
        sort: params.sort ?? "rating",
        trending: params.trending ?? false,
        limit: PER_PAGE,
        page: currentPage,
      }),
  });

  const setSearch = (patch: Partial<MoviesSearch>) => {
    // Reset to page 1 when filters change (unless page itself is being set)
    const resetPage = !("page" in patch);
    void navigate({ search: (prev) => ({ ...prev, ...patch, ...(resetPage ? { page: undefined } : {}) }) });
  };

  // Real-time debounced search
  const handleSearchChange = (value: string) => {
    setTerm(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch({ search: value.trim() || undefined });
    }, 300);
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const movies = query.data?.movies ?? [];
  const genres = query.data?.genres ?? [];
  const years = query.data?.years ?? [];
  const totalPages = query.data?.total_pages ?? 1;
  const totalCount = query.data?.total_count ?? 0;

  const startItem = totalCount > 0 ? (currentPage - 1) * PER_PAGE + 1 : 0;
  const endItem = Math.min(currentPage * PER_PAGE, totalCount);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-4xl">Browse Movies</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Every result is queried live from the Supabase (PostgreSQL) database through the PHP API.
      </p>

      <div className="mt-6 grid gap-4 rounded-lg border border-border bg-card/50 p-4 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Label htmlFor="movie-search" className="text-xs uppercase text-muted-foreground">
            Search title, director or cast
          </Label>
          <div className="relative mt-1.5">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="movie-search"
              value={term}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="e.g. Nolan, Inception, Keanu Reeves"
              className="pl-9"
            />
          </div>
        </div>

        <div>
          <Label className="text-xs uppercase text-muted-foreground">Genre</Label>
          <Select
            value={params.genre ?? "all"}
            onValueChange={(value) => setSearch({ genre: value === "all" ? undefined : value })}
          >
            <SelectTrigger className="mt-1.5">
              <SelectValue placeholder="All genres" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All genres</SelectItem>
              {genres.map((genre) => (
                <SelectItem key={genre} value={genre}>
                  {genre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs uppercase text-muted-foreground">Release year</Label>
          <Select
            value={params.year ?? "all"}
            onValueChange={(value) => setSearch({ year: value === "all" ? undefined : value })}
          >
            <SelectTrigger className="mt-1.5">
              <SelectValue placeholder="All years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs uppercase text-muted-foreground">Sort by</Label>
          <Select
            value={params.sort ?? "rating"}
            onValueChange={(value) => setSearch({ sort: value as MovieListFilters["sort"] })}
          >
            <SelectTrigger className="mt-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((sort) => (
                <SelectItem key={sort.value} value={sort.value}>
                  {sort.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          variant={params.trending ? "default" : "outline"}
          size="sm"
          onClick={() => setSearch({ trending: params.trending ? undefined : true })}
        >
          Trending only
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setTerm("");
            void navigate({
              search: {
                search: undefined,
                genre: undefined,
                year: undefined,
                sort: undefined,
                trending: undefined,
                page: undefined,
              },
            });
          }}
        >
          Reset filters
        </Button>
        <span className="ml-auto text-sm text-muted-foreground">
          {query.isSuccess
            ? totalCount > 0
              ? `Showing ${startItem}–${endItem} of ${totalCount} movie(s)`
              : "0 movie(s)"
            : null}
        </span>
      </div>

      <div className="mt-6">
        {query.isLoading ? (
          <LoadingState label="Loading movies..." />
        ) : query.isError ? (
          <ErrorState
            message={
              query.error instanceof ApiError
                ? query.error.message
                : "Unable to load movies. Please try again."
            }
            onRetry={() => void query.refetch()}
          />
        ) : movies.length === 0 ? (
          <EmptyState
            title="No movies found."
            description="Try a different search term, genre or release year."
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
              {movies.map((movie) => (
                <MovieCard key={movie.movie_id} movie={movie} />
              ))}
            </div>
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onPageChange={(p) => {
                setSearch({ page: p });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
