/**
 * CineMatch API client.
 *
 * The React app NEVER talks to the database directly. Every request goes to the PHP REST API
 * (default: http://localhost:8080/cinematch-api) which connects to Supabase PostgreSQL.
 *
 * Override the base URL with VITE_API_BASE_URL in .env if your PHP API runs on another host/port.
 */
export const API_BASE_URL: string =
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost/cinematch-api";

export type Role = "user" | "admin";

export interface User {
  user_id: number;
  username: string;
  email: string;
  role: Role;
  is_banned: boolean;
  created_at: string;
  stats?: {
    ratings: number;
    reviews: number;
    watchlist: number;
  };
}

export interface Movie {
  movie_id: number;
  title: string;
  genre: string;
  release_year: number;
  runtime: number;
  director: string;
  cast_list: string;
  plot: string;
  poster_url: string;
  poster_public_id?: string | null;
  trailer_url: string;
  trending: boolean;
  average_rating: number;
  total_ratings: number;
  in_watchlist?: boolean;
  my_rating?: number | null;
  recommendation_score?: number;
  reason?: string;
}

export interface Review {
  review_id: number;
  user_id: number;
  movie_id: number;
  username: string;
  movie_title?: string;
  rating: number;
  review_text: string;
  created_at: string;
  updated_at: string;
}

export interface AdminStats {
  total_users: number;
  total_movies: number;
  total_reviews: number;
  total_ratings: number;
  total_watchlist: number;
  banned_users: number;
  average_rating: number;
  genre_breakdown: { genre: string; movies: number }[];
  rating_distribution: { bucket: string; count: number }[];
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type Json = Record<string, unknown>;

async function parseApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let payload: { success?: boolean; message?: string } & Json = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError("Something went wrong. Please try again.", response.status);
  }

  if (!response.ok || payload.success === false) {
    throw new ApiError(
      typeof payload.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
      response.status,
    );
  }

  return payload as T;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: Json | FormData;
    params?: Record<string, string | number | undefined>;
  } = {},
): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== "" && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> =
    options.body && !isFormData ? { "Content-Type": "application/json" } : {};

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? "GET",
      credentials: "include",
      headers,
      body: options.body
        ? isFormData
          ? (options.body as FormData)
          : JSON.stringify(options.body)
        : null,
    });
  } catch {
    throw new ApiError(
      "Unable to connect to server. Make sure the PHP API and Supabase connection are configured and running.",
    );
  }

  return parseApiResponse<T>(response);
}

export interface MovieListFilters {
  search?: string;
  genre?: string;
  year?: string | number;
  sort?: "title" | "rating" | "newest" | "oldest";
  trending?: boolean;
  limit?: number;
  page?: number;
}

export interface MovieListResponse {
  success: true;
  movies: Movie[];
  genres: string[];
  years: number[];
  total_count: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export const api = {
  /* ---------------- auth ---------------- */
  register: (body: {
    username: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => request<{ success: true; message: string }>("/auth/register.php", { method: "POST", body }),

  login: (body: { email: string; password: string }) =>
    request<{ success: true; user: User }>("/auth/login.php", { method: "POST", body }),

  logout: () => request<{ success: true }>("/auth/logout.php", { method: "POST" }),

  session: () => request<{ success: true; user: User | null }>("/auth/session.php"),

  /* ---------------- movies ---------------- */
  listMovies: (filters: MovieListFilters = {}) =>
    request<MovieListResponse>("/movies/list.php", {
      params: {
        search: filters.search,
        genre: filters.genre,
        year: filters.year,
        sort: filters.sort,
        trending: filters.trending ? 1 : undefined,
        limit: filters.limit,
        page: filters.page,
      },
    }),

  getMovie: (id: number | string) =>
    request<{ success: true; movie: Movie; reviews: Review[] }>("/movies/get.php", {
      params: { id },
    }),

  createMovie: (body: Json) =>
    request<{ success: true; message: string; movie_id: number }>("/movies/create.php", {
      method: "POST",
      body,
    }),

  updateMovie: (body: Json) =>
    request<{ success: true; message: string }>("/movies/update.php", { method: "POST", body }),

  deleteMovie: (movie_id: number) =>
    request<{ success: true; message: string }>("/movies/delete.php", {
      method: "POST",
      body: { movie_id },
    }),

  uploadPosterFile: (file: File, movieId?: number) => {
    const fd = new FormData();
    fd.append("poster", file);
    if (movieId && movieId > 0) fd.append("movie_id", String(movieId));
    return request<{
      success: true;
      message: string;
      poster_url: string;
      poster_public_id: string;
    }>("/movies/upload_poster.php", {
      method: "POST",
      body: fd,
    });
  },

  uploadPosterUrl: (imageUrl: string, movieId?: number) =>
    request<{
      success: true;
      message: string;
      poster_url: string;
      poster_public_id: string;
    }>("/movies/upload_poster.php", {
      method: "POST",
      body: {
        image_url: imageUrl,
        ...(movieId && movieId > 0 ? { movie_id: movieId } : {}),
      },
    }),

  /* ---------------- reviews & ratings ---------------- */
  listReviews: (params: { movie_id?: number; user_id?: number; search?: string } = {}) =>
    request<{ success: true; reviews: Review[] }>("/reviews/list.php", { params }),

  saveReview: (body: { movie_id: number; rating: number; review_text?: string }) =>
    request<{ success: true; message: string }>("/reviews/create.php", { method: "POST", body }),

  updateReview: (body: { review_id: number; rating: number; review_text?: string }) =>
    request<{ success: true; message: string }>("/reviews/update.php", { method: "POST", body }),

  deleteReview: (review_id: number) =>
    request<{ success: true; message: string }>("/reviews/delete.php", {
      method: "POST",
      body: { review_id },
    }),

  /* ---------------- watchlist ---------------- */
  listWatchlist: () => request<{ success: true; movies: Movie[] }>("/watchlist/list.php"),

  addToWatchlist: (movie_id: number) =>
    request<{ success: true; message: string }>("/watchlist/add.php", {
      method: "POST",
      body: { movie_id },
    }),

  removeFromWatchlist: (movie_id: number) =>
    request<{ success: true; message: string }>("/watchlist/remove.php", {
      method: "POST",
      body: { movie_id },
    }),

  /* ---------------- recommendations ---------------- */
  recommendations: (limit = 12) =>
    request<{
      success: true;
      personalized: boolean;
      heading: string;
      explanation: string;
      preferred_genres: { genre: string; weight: number }[];
      recommendations: Movie[];
    }>("/recommendations/recommendations.php", { params: { limit } }),

  /* ---------------- admin ---------------- */
  adminDashboard: () => request<{ success: true; stats: AdminStats }>("/admin/dashboard.php"),

  adminUsers: (search?: string) =>
    request<{ success: true; users: User[] }>("/admin/users.php", { params: { search } }),

  adminUpdateUser: (body: { user_id: number; action: "ban" | "unban" | "role"; role?: Role }) =>
    request<{ success: true; message: string }>("/admin/users.php", { method: "POST", body }),

  adminReviews: (search?: string) =>
    request<{ success: true; reviews: Review[] }>("/admin/reviews.php", { params: { search } }),

  adminDeleteReview: (review_id: number) =>
    request<{ success: true; message: string }>("/admin/reviews.php", {
      method: "POST",
      body: { action: "delete", review_id },
    }),
};

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

/** Format-only email validation — the system never verifies real mailboxes. */
export function isValidEmailFormat(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}
