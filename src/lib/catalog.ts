import { api } from "@/lib/api";

export type Movie = {
  id: number;
  title: string;
  genre: string;
  release_year: number;
  runtime: number;
  director: string;
  cast_list: string;
  plot: string;
  poster_url: string;
  trailer_id: string;
  trending: boolean | number;
  created_at?: string;
  avg_rating?: number;
  rating_count?: number;
};

export type Review = {
  id: number;
  movie_id: number;
  user_id: number;
  username?: string;
  rating: number;
  comment: string;
  created_at: string;
  profiles?: { username: string } | null;
};

export async function fetchMovies(): Promise<Movie[]> {
  const result = await api.listMovies();
  const movies: Movie[] = (result?.data || result || []) as Movie[];
  return movies.map((m) => ({
    ...m,
    trending: m.trending === 1 || m.trending === true,
    avg_rating: Number(m.avg_rating) || 0,
  }));
}

export async function fetchReviews(): Promise<Review[]> {
  const result = await api.listReviews();
  return (result?.data || result || []) as Review[];
}

export function averageScore(reviews: Review[], movieId: number) {
  const list = reviews.filter((r) => r.movie_id === movieId);
  if (list.length === 0) return { avg: 0, count: 0 };
  return {
    avg: list.reduce((sum, r) => sum + r.rating, 0) / list.length,
    count: list.length,
  };
}

export function recommend(
  movies: Movie[],
  reviews: Review[],
  userId: number | null,
  watchlistIds: number[],
): Movie[] {
  if (!userId) return [];
  const mine = reviews.filter((r) => r.user_id === userId);
  const likedIds = new Set([...mine.filter((r) => r.rating >= 7).map((r) => r.movie_id), ...watchlistIds]);
  const seen = new Set(mine.map((r) => r.movie_id));

  const genreScore = new Map<string, number>();
  movies
    .filter((m) => likedIds.has(m.id))
    .forEach((m) => genreScore.set(m.genre, (genreScore.get(m.genre) ?? 0) + 1));

  if (genreScore.size === 0) return [];

  return movies
    .filter((m) => !seen.has(m.id) && !watchlistIds.includes(m.id) && genreScore.has(m.genre))
    .map((m) => ({
      movie: m,
      score: (genreScore.get(m.genre) ?? 0) * 2 + averageScore(reviews, m.id).avg,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.movie);
}
