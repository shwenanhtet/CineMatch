import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CloudUpload, Loader2, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, type Movie, type Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { isCloudinaryUrl } from "@/lib/cloudinary";
import { Poster } from "@/components/Poster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pagination } from "@/components/Pagination";
import { LoadingState, ErrorState } from "@/components/States";

export const Route = createFileRoute("/admin")({ component: AdminPage });

const blank = {
  title: "",
  genre: "",
  release_year: "",
  runtime: "",
  director: "",
  cast_list: "",
  plot: "",
  poster_url: "",
  poster_public_id: "",
  trailer_url: "",
  trending: false,
};

const ADMIN_MOVIES_PER_PAGE = 12;

function AdminPage() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();

  // Search state for users/reviews
  const [search, setSearch] = useState("");

  // Movie management state
  const [movieSearch, setMovieSearch] = useState("");
  const [movieSearchQuery, setMovieSearchQuery] = useState("");
  const [moviePage, setMoviePage] = useState(1);
  const movieDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const posterFileInputRef = useRef<HTMLInputElement | null>(null);

  // Debounced movie search
  const handleMovieSearchChange = (value: string) => {
    setMovieSearch(value);
    if (movieDebounceRef.current) clearTimeout(movieDebounceRef.current);
    movieDebounceRef.current = setTimeout(() => {
      setMovieSearchQuery(value.trim());
      setMoviePage(1);
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (movieDebounceRef.current) clearTimeout(movieDebounceRef.current);
    };
  }, []);

  // Queries
  const stats = useQuery({
    queryKey: ["adminStats"],
    queryFn: api.adminDashboard,
    enabled: isAdmin,
  });
  const users = useQuery({
    queryKey: ["adminUsers", search],
    queryFn: () => api.adminUsers(search),
    enabled: isAdmin,
  });
  const reviews = useQuery({
    queryKey: ["adminReviews", search],
    queryFn: () => api.adminReviews(search),
    enabled: isAdmin,
  });
  const movies = useQuery({
    queryKey: ["adminMovies", movieSearchQuery, moviePage],
    queryFn: () =>
      api.listMovies({
        limit: ADMIN_MOVIES_PER_PAGE,
        sort: "title",
        ...(movieSearchQuery ? { search: movieSearchQuery } : {}),
        page: moviePage,
      }),
    enabled: isAdmin,
  });

  // Mutations
  const save = useMutation({
    mutationFn: () =>
      editing
        ? api.updateMovie({
            movie_id: editing,
            ...form,
            release_year: Number(form.release_year),
            runtime: Number(form.runtime),
          })
        : api.createMovie({
            ...form,
            release_year: Number(form.release_year),
            runtime: Number(form.runtime),
          }),
    onSuccess: (d) => {
      toast.success(d.message);
      setForm(blank);
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["adminMovies"] });
      void qc.invalidateQueries({ queryKey: ["movies"] });
      void qc.invalidateQueries({ queryKey: ["adminStats"] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Unable to save movie."),
  });

  const del = useMutation({
    mutationFn: api.deleteMovie,
    onSuccess: (d) => {
      toast.success(d.message);
      void qc.invalidateQueries({ queryKey: ["adminMovies"] });
      void qc.invalidateQueries({ queryKey: ["movies"] });
      void qc.invalidateQueries({ queryKey: ["adminStats"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const applyUploadedPoster = (d: {
    message: string;
    poster_url: string;
    poster_public_id: string;
  }) => {
    setForm((prev) => ({
      ...prev,
      poster_url: d.poster_url,
      poster_public_id: d.poster_public_id,
    }));
    toast.success(d.message);
  };

  const uploadPosterFile = useMutation({
    mutationFn: (file: File) => api.uploadPosterFile(file, editing ?? undefined),
    onSuccess: applyUploadedPoster,
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Unable to upload poster."),
  });

  const uploadPosterUrl = useMutation({
    mutationFn: (imageUrl: string) => api.uploadPosterUrl(imageUrl, editing ?? undefined),
    onSuccess: applyUploadedPoster,
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Unable to import poster URL."),
  });

  const userAct = useMutation({
    mutationFn: api.adminUpdateUser,
    onSuccess: (d) => {
      toast.success(d.message);
      void qc.invalidateQueries({ queryKey: ["adminUsers"] });
      void qc.invalidateQueries({ queryKey: ["adminStats"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const reviewDel = useMutation({
    mutationFn: api.adminDeleteReview,
    onSuccess: (d) => {
      toast.success(d.message);
      void qc.invalidateQueries({ queryKey: ["adminReviews"] });
      void qc.invalidateQueries({ queryKey: ["adminStats"] });
    },
    onError: (e) => toast.error(e.message),
  });

  // Guards
  if (!isAdmin)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-4xl">Administrator access required</h1>
        <p className="mt-3 text-muted-foreground">
          You must sign in with an administrator account.
        </p>
        <Link to="/login">
          <Button className="mt-6">Login</Button>
        </Link>
      </div>
    );

  if (stats.isLoading)
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <LoadingState label="Loading administrator dashboard..." />
      </div>
    );

  if (stats.isError || !stats.data)
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <ErrorState
          message={
            stats.error instanceof ApiError ? stats.error.message : "Unable to load dashboard."
          }
        />
      </div>
    );

  const s = stats.data.stats;
  const movieRows = movies.data?.movies ?? [];
  const movieTotalPages = movies.data?.total_pages ?? 1;
  const movieTotalCount = movies.data?.total_count ?? 0;
  const userRows = users.data?.users ?? [];
  const reviewRows = reviews.data?.reviews ?? [];

  const startEdit = (m: Movie) => {
    setEditing(m.movie_id);
    setForm({
      title: m.title,
      genre: m.genre,
      release_year: String(m.release_year),
      runtime: String(m.runtime),
      director: m.director,
      cast_list: m.cast_list,
      plot: m.plot,
      poster_url: m.poster_url ?? "",
      poster_public_id: m.poster_public_id ?? "",
      trailer_url: m.trailer_url ?? "",
      trending: !!m.trending,
    });
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {/* Header */}
      <div>
        <h1 className="text-4xl">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage CineMatch data, users, movies and reviews.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {(
          [
            ["Users", s.total_users],
            ["Movies", s.total_movies],
            ["Reviews", s.total_reviews],
            ["Ratings", s.total_ratings],
            ["Watchlist", s.total_watchlist],
            ["Banned", s.banned_users],
            ["Avg rating", s.average_rating.toFixed(1)],
          ] as const
        ).map(([l, v]) => (
          <div key={String(l)} className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs uppercase text-muted-foreground">{l}</p>
            <p className="mt-1 text-2xl font-semibold text-primary">{v}</p>
          </div>
        ))}
      </div>

      {/* Movie Management */}
      <section className="mt-10">
        <h2 className="text-3xl">Movie Management</h2>

        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Movie List with Search & Pagination */}
          <div>
            <div className="mb-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={movieSearch}
                  onChange={(e) => handleMovieSearchChange(e.target.value)}
                  placeholder="Search movies by title, genre, director..."
                  className="pl-9"
                />
              </div>
              {movies.isSuccess && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {movieTotalCount} movie(s) found
                </p>
              )}
            </div>

            <div className="space-y-2">
              {movieRows.map((m) => (
                <div
                  key={m.movie_id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.genre} · {m.release_year} · {m.average_rating.toFixed(1)}/10
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => startEdit(m)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        window.confirm("Delete this movie and its ratings/reviews?") &&
                        del.mutate(m.movie_id)
                      }
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              page={moviePage}
              totalPages={movieTotalPages}
              onPageChange={(p) => setMoviePage(p)}
            />
          </div>

          {/* Movie Form */}
          <form
            className="rounded-lg border border-border bg-card p-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <h3 className="text-2xl">{editing ? "Edit Movie" : "Add Movie"}</h3>
            {(
              [
                ["title", "Title"],
                ["genre", "Genre"],
                ["release_year", "Year"],
                ["runtime", "Runtime (minutes)"],
                ["director", "Director"],
                ["cast_list", "Cast"],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <Label>{l}</Label>
                <Input
                  value={String(form[k])}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}

            <div className="space-y-2 rounded-md border border-border bg-background/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label>Poster (Cloudinary)</Label>
                {form.poster_url ? (
                  <Badge variant={isCloudinaryUrl(form.poster_url) ? "default" : "secondary"}>
                    {isCloudinaryUrl(form.poster_url) ? "Cloudinary" : "External URL"}
                  </Badge>
                ) : null}
              </div>

              <div className="flex items-start gap-3">
                <Poster
                  src={form.poster_url}
                  alt={form.title ? `${form.title} poster preview` : "Poster preview"}
                  width={240}
                  className="h-24 w-16 shrink-0 rounded border border-border"
                />
                <div className="flex flex-1 flex-col gap-2">
                  <input
                    ref={posterFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) uploadPosterFile.mutate(file);
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={uploadPosterFile.isPending || uploadPosterUrl.isPending}
                      onClick={() => posterFileInputRef.current?.click()}
                    >
                      {uploadPosterFile.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CloudUpload className="h-3.5 w-3.5" />
                      )}
                      {uploadPosterFile.isPending ? "Uploading..." : "Upload image"}
                    </Button>
                    {form.poster_url ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="gap-1 text-muted-foreground"
                        onClick={() => setForm({ ...form, poster_url: "", poster_public_id: "" })}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Clear
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG, WebP, GIF or AVIF (max 10 MB). External URLs auto-mirror to Cloudinary
                    on save.
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="https://... (uploaded URL or paste external URL)"
                  value={form.poster_url}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      poster_url: e.target.value,
                      poster_public_id: "",
                    })
                  }
                />
                {form.poster_url && !isCloudinaryUrl(form.poster_url) ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploadPosterUrl.isPending || uploadPosterFile.isPending}
                    onClick={() => uploadPosterUrl.mutate(form.poster_url)}
                  >
                    {uploadPosterUrl.isPending ? "Importing..." : "Mirror"}
                  </Button>
                ) : null}
              </div>
            </div>

            <div>
              <Label>Trailer URL</Label>
              <Input
                value={form.trailer_url}
                onChange={(e) => setForm({ ...form, trailer_url: e.target.value })}
              />
            </div>
            <div>
              <Label>Plot</Label>
              <Textarea
                value={form.plot}
                onChange={(e) => setForm({ ...form, plot: e.target.value })}
                rows={4}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.trending}
                onChange={(e) => setForm({ ...form, trending: e.target.checked })}
              />{" "}
              Trending
            </label>
            <div className="flex gap-2">
              <Button
                disabled={save.isPending || uploadPosterFile.isPending || uploadPosterUrl.isPending}
              >
                {save.isPending ? "Saving..." : editing ? "Update movie" : "Create movie"}
              </Button>
              {editing ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditing(null);
                    setForm(blank);
                  }}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </div>
      </section>

      {/* User Management */}
      <section className="mt-10">
        <h2 className="text-3xl">User Management</h2>
        <div className="mt-3 mb-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users/reviews"
            className="max-w-xs"
          />
        </div>
        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary">
              <tr>
                <th className="p-3 text-left">User</th>
                <th className="p-3 text-left">Role</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {userRows.map((u) => (
                <tr key={u.user_id} className="border-t border-border">
                  <td className="p-3">
                    {u.username}
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="p-3">{u.role}</td>
                  <td className="p-3">{u.is_banned ? "Banned" : "Active"}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          userAct.mutate({
                            user_id: u.user_id,
                            action: u.is_banned ? "unban" : "ban",
                          })
                        }
                      >
                        {u.is_banned ? "Unban" : "Ban"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          userAct.mutate({
                            user_id: u.user_id,
                            action: "role",
                            role: (u.role === "admin" ? "user" : "admin") as Role,
                          })
                        }
                      >
                        {u.role === "admin" ? "Make user" : "Make admin"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Review Moderation */}
      <section className="mt-10">
        <h2 className="text-3xl">Review Moderation</h2>
        <div className="mt-4 space-y-3">
          {reviewRows.map((r) => (
            <article key={r.review_id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <b>{r.username}</b> reviewed{" "}
                  <Link
                    to="/movie/$id"
                    params={{ id: String(r.movie_id) }}
                    className="text-primary underline"
                  >
                    {r.movie_title}
                  </Link>
                </div>
                <span className="text-primary">{r.rating.toFixed(1)}/10</span>
              </div>
              {r.review_text && <p className="mt-2 text-sm">{r.review_text}</p>}
              <Button
                className="mt-3"
                size="sm"
                variant="destructive"
                onClick={() =>
                  window.confirm("Delete this review?") && reviewDel.mutate(r.review_id)
                }
              >
                Delete review
              </Button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
