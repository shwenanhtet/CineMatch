-- ROLES ENUM
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  banned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- USER ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_banned(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT banned FROM public.profiles WHERE id = _user_id), false);
$$;

-- MOVIES
CREATE TABLE public.movies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  genre text NOT NULL,
  release_year integer NOT NULL,
  runtime integer NOT NULL DEFAULT 100,
  director text NOT NULL DEFAULT '',
  cast_list text NOT NULL DEFAULT '',
  plot text NOT NULL DEFAULT '',
  poster_url text NOT NULL DEFAULT '',
  trailer_id text NOT NULL DEFAULT '',
  trending boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.movies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.movies TO authenticated;
GRANT ALL ON public.movies TO service_role;
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;

-- REVIEWS
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (movie_id, user_id)
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- WATCHLIST
CREATE TABLE public.watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movie_id uuid NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, movie_id)
);
GRANT SELECT, INSERT, DELETE ON public.watchlist TO authenticated;
GRANT ALL ON public.watchlist TO service_role;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;

-- POLICIES
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id AND banned = false);
CREATE POLICY "profiles_admin_update" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "roles_read_auth" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "roles_admin_insert" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "roles_admin_delete" ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "movies_public_read" ON public.movies FOR SELECT USING (true);
CREATE POLICY "movies_admin_write" ON public.movies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "reviews_public_read" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "reviews_insert_own" ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_banned(auth.uid()) = false);
CREATE POLICY "reviews_update_own" ON public.reviews FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "reviews_delete_own" ON public.reviews FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "reviews_admin_delete" ON public.reviews FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "watchlist_own_read" ON public.watchlist FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "watchlist_own_insert" ON public.watchlist FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_banned(auth.uid()) = false);
CREATE POLICY "watchlist_own_delete" ON public.watchlist FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- NEW USER TRIGGER (bootstrap admin: alice@gmail.com)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'username', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;

  IF lower(NEW.email) = 'alice@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- DEMO CATALOG
INSERT INTO public.movies (title, genre, release_year, runtime, director, cast_list, plot, poster_url, trailer_id, trending) VALUES
('Inception','Sci-Fi',2010,148,'Christopher Nolan','Leonardo DiCaprio, Joseph Gordon-Levitt, Elliot Page','A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.','https://picsum.photos/seed/inception/400/600','YoHD9XEInc0',true),
('The Dark Knight','Action',2008,152,'Christopher Nolan','Christian Bale, Heath Ledger, Aaron Eckhart','Batman faces the Joker, a criminal mastermind who plunges Gotham City into anarchy.','https://picsum.photos/seed/darkknight/400/600','EXeTwQWrcwY',true),
('Interstellar','Sci-Fi',2014,169,'Christopher Nolan','Matthew McConaughey, Anne Hathaway, Jessica Chastain','A team of explorers travel through a wormhole in space in an attempt to ensure humanity''s survival.','https://picsum.photos/seed/interstellar/400/600','zSWdZVtXT7E',false),
('Parasite','Thriller',2019,132,'Bong Joon-ho','Song Kang-ho, Lee Sun-kyun, Cho Yeo-jeong','Greed and class discrimination threaten the newly formed symbiotic relationship between two families.','https://picsum.photos/seed/parasite/400/600','5xH0HfJHsaY',true),
('Spirited Away','Animation',2001,125,'Hayao Miyazaki','Rumi Hiiragi, Miyu Irino, Mari Natsuki','A young girl wanders into a world of spirits and must work to free herself and her parents.','https://picsum.photos/seed/spirited/400/600','ByXuk9QqQkk',false),
('Mad Max: Fury Road','Action',2015,120,'George Miller','Tom Hardy, Charlize Theron, Nicholas Hoult','In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler in search of her homeland.','https://picsum.photos/seed/madmax/400/600','hEJnMQG9ev8',false),
('The Matrix','Sci-Fi',1999,136,'The Wachowskis','Keanu Reeves, Laurence Fishburne, Carrie-Anne Moss','A hacker learns the shocking truth about his reality and his role in the war against its controllers.','https://picsum.photos/seed/matrix/400/600','vKQi3bBA1y8',false),
('Whiplash','Drama',2014,106,'Damien Chazelle','Miles Teller, J.K. Simmons, Melissa Benoist','A promising young drummer enrolls at a conservatory where an abusive instructor pushes him to his limit.','https://picsum.photos/seed/whiplash/400/600','7d_jQycdQGo',false),
('Get Out','Horror',2017,104,'Jordan Peele','Daniel Kaluuya, Allison Williams, Bradley Whitford','A young man uncovers a disturbing secret when he meets his girlfriend''s family for the first time.','https://picsum.photos/seed/getout/400/600','DzfpyUB60YY',false),
('Dune','Sci-Fi',2021,155,'Denis Villeneuve','Timothee Chalamet, Rebecca Ferguson, Oscar Isaac','A noble family becomes embroiled in a war for control over the galaxy''s most valuable asset.','https://picsum.photos/seed/dune/400/600','8g18jFHCLXk',true),
('Everything Everywhere All at Once','Adventure',2022,139,'Daniel Kwan, Daniel Scheinert','Michelle Yeoh, Ke Huy Quan, Jamie Lee Curtis','A laundromat owner discovers she must connect with parallel universe versions of herself to save existence.','https://picsum.photos/seed/eeaao/400/600','wxN1T1uxQ2g',true),
('La La Land','Romance',2016,128,'Damien Chazelle','Ryan Gosling, Emma Stone, John Legend','A jazz pianist and an aspiring actress fall in love while pursuing their dreams in Los Angeles.','https://picsum.photos/seed/lalaland/400/600','0pdqf4P9MB8',false);
