import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookmarkCheck,
  BookmarkPlus,
  Clock,
  Film,
  Pencil,
  Star,
  Trash2,
  Youtube,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Poster } from "@/components/Poster";
import { ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/movie/$id")({
  head: () => ({
    meta: [
      { title: "Movie details — CineMatch" },
      {
        name: "description",
        content:
          "See the plot, cast, average rating out of 10 and community reviews for this movie, then rate it or add it to your Watch Later list.",
      },
      { property: "og:title", content: "Movie details — CineMatch" },
      {
        property: "og:description",
        content: "Ratings, reviews and Watch Later management for every CineMatch movie.",
      },
    ],
  }),
  component: MovieDetailPage,
});

const RATING_OPTIONS = Array.from({ length: 19 }, (_, index) => (10 - index * 0.5).toFixed(1));

function StarMeter({ value }: { value: number }) {
  const filled = Math.round(value);
  return (
    <span className="text-lg tracking-tight text-primary" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (i < filled ? "★" : "☆")).join("")}
    </span>
  );
}

function MovieDetailPage() {
  const { id } = Route.useParams();
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  const [rating, setRating] = useState<string>("");
  const [reviewText, setReviewText] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);

  const movieQuery = useQuery({
    queryKey: ["movie", id],
    queryFn: () => api.getMovie(id),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["movie", id] });
    void queryClient.invalidateQueries({ queryKey: ["movies"] });
    void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    void queryClient.invalidateQueries({ queryKey: ["watchlist"] });
  };

  const saveReview = useMutation({
    mutationFn: async () => {
      const numeric = Number(rating);
      if (!rating || Number.isNaN(numeric)) throw new ApiError("Please select a rating.");
      if (numeric < 1 || numeric > 10) throw new ApiError("Rating must be between 1 and 10.");
      if (editingId) {
        return api.updateReview({
          review_id: editingId,
          rating: numeric,
          review_text: reviewText.trim(),
        });
      }
      return api.saveReview({
        movie_id: Number(id),
        rating: numeric,
        review_text: reviewText.trim(),
      });
    },
    onSuccess: (data) => {
      toast.success(data.message);
      setEditingId(null);
      setReviewText("");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteReview = useMutation({
    mutationFn: (reviewId: number) => api.deleteReview(reviewId),
    onSuccess: (data) => {
      toast.success(data.message);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const watchlistToggle = useMutation({
    mutationFn: (inList: boolean) =>
      inList ? api.removeFromWatchlist(Number(id)) : api.addToWatchlist(Number(id)),
    onSuccess: (data) => {
      toast.success(data.message);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  if (movieQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <LoadingState label="Loading movie..." />
      </div>
    );
  }

  if (movieQuery.isError || !movieQuery.data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <ErrorState
          message={
            movieQuery.error instanceof ApiError ? movieQuery.error.message : "Movie not found."
          }
          onRetry={() => void movieQuery.refetch()}
        />
      </div>
    );
  }

  const movie = movieQuery.data.movie;
  const reviews = movieQuery.data.reviews;
  const myReview = user ? reviews.find((review) => review.user_id === user.user_id) : undefined;

  const startEdit = () => {
    if (!myReview) return;
    setEditingId(myReview.review_id);
    setRating(myReview.rating.toFixed(1));
    setReviewText(myReview.review_text ?? "");
  };

  return (
    <div>
      <div className="hero-surface border-b border-border">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-[260px_1fr]">
          <Poster
            src={movie.poster_url}
            alt={`${movie.title} poster`}
            width={800}
            className="card-elevated aspect-[2/3] w-full rounded-lg md:w-[260px]"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{movie.genre}</Badge>
              {movie.trending ? (
                <Badge className="bg-accent text-accent-foreground">Trending</Badge>
              ) : null}
            </div>
            <h1 className="mt-3 text-5xl">{movie.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Film className="h-4 w-4" /> {movie.release_year}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" /> {movie.runtime} min
              </span>
              <span>Directed by {movie.director}</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <div>
                <StarMeter value={movie.average_rating} />
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-primary">
                    Average: {movie.average_rating.toFixed(1)}/10
                  </span>{" "}
                  · {movie.total_ratings} rating(s)
                </p>
              </div>
              {typeof movie.my_rating === "number" ? (
                <Badge className="gap-1 bg-primary/15 text-primary">
                  <Star className="h-3 w-3 fill-current" /> Your rating:{" "}
                  {movie.my_rating.toFixed(1)}
                </Badge>
              ) : null}
            </div>

            <p className="mt-5 max-w-3xl text-sm leading-relaxed text-foreground/90">
              {movie.plot}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Cast: </span>
              {movie.cast_list}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {movie.trailer_url ? (
                <a href={movie.trailer_url} target="_blank" rel="noreferrer">
                  <Button variant="outline" className="gap-2">
                    <Youtube className="h-4 w-4" /> Watch trailer
                  </Button>
                </a>
              ) : null}
              {user ? (
                <Button
                  variant={movie.in_watchlist ? "secondary" : "default"}
                  className="gap-2"
                  disabled={watchlistToggle.isPending}
                  onClick={() => watchlistToggle.mutate(Boolean(movie.in_watchlist))}
                >
                  {movie.in_watchlist ? (
                    <>
                      <BookmarkCheck className="h-4 w-4" /> Remove from Watch Later
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-4 w-4" /> Add to Watch Later
                    </>
                  )}
                </Button>
              ) : (
                <Link to="/login">
                  <Button variant="outline">Log in to rate & save</Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 lg:grid-cols-[1fr_360px]">
        <section>
          <h2 className="text-3xl">Reviews ({reviews.length})</h2>
          <div className="mt-4 space-y-4">
            {reviews.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-card/40 p-6 text-sm text-muted-foreground">
                No reviews yet. Be the first to review this movie.
              </p>
            ) : (
              reviews.map((review) => (
                <article
                  key={review.review_id}
                  className="rounded-lg border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-card-foreground">{review.username}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge className="gap-1 bg-primary/15 text-primary">
                      <Star className="h-3 w-3 fill-current" /> {review.rating.toFixed(1)}/10
                    </Badge>
                  </div>
                  {review.review_text ? (
                    <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">
                      {review.review_text}
                    </p>
                  ) : (
                    <p className="mt-3 text-sm italic text-muted-foreground">
                      Rated without a written review.
                    </p>
                  )}
                  {user && (review.user_id === user.user_id || isAdmin) ? (
                    <div className="mt-3 flex gap-2">
                      {review.user_id === user.user_id ? (
                        <Button size="sm" variant="outline" className="gap-1" onClick={startEdit}>
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-1"
                        disabled={deleteReview.isPending}
                        onClick={() => {
                          if (window.confirm("Delete this review permanently?")) {
                            deleteReview.mutate(review.review_id);
                          }
                        }}
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </Button>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
        </section>

        <aside className="h-fit rounded-lg border border-border bg-card p-5">
          <h2 className="text-2xl">{myReview ? "Update your rating" : "Rate this movie"}</h2>
          {!user ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Please log in to rate this movie.{" "}
              <Link to="/login" className="text-primary underline">
                Log in
              </Link>
            </p>
          ) : (
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                saveReview.mutate();
              }}
            >
              <div>
                <Label className="text-xs uppercase text-muted-foreground">
                  Rating (1.0 – 10.0)
                </Label>
                <Select value={rating} onValueChange={setRating}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue placeholder="Select a rating" />
                  </SelectTrigger>
                  <SelectContent>
                    {RATING_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option} / 10
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="review-text" className="text-xs uppercase text-muted-foreground">
                  Review (optional)
                </Label>
                <Textarea
                  id="review-text"
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  rows={5}
                  placeholder="What did you think about this movie?"
                  className="mt-1.5"
                />
              </div>
              <Button type="submit" className="w-full" disabled={saveReview.isPending}>
                {saveReview.isPending
                  ? "Saving..."
                  : editingId
                    ? "Update review"
                    : myReview
                      ? "Save rating & review"
                      : "Submit rating & review"}
              </Button>
              {myReview ? (
                <p className="text-xs text-muted-foreground">
                  You already rated this movie {myReview.rating.toFixed(1)}/10. Submitting again
                  updates your existing rating — duplicates are blocked by the database.
                </p>
              ) : null}
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
