-- =============================================
-- CineMatch - Movie Discovery System Database
-- Database: cinematch_db
-- =============================================

CREATE DATABASE IF NOT EXISTS cinematch_db
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE cinematch_db;

-- =============================================
-- Drop tables in correct order
-- =============================================
DROP TABLE IF EXISTS watchlist;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS movies;
DROP TABLE IF EXISTS users;

-- =============================================
-- Table: users
-- =============================================
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  banned TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_username (username),
  INDEX idx_email (email),
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- Table: movies
-- =============================================
CREATE TABLE movies (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  genre VARCHAR(100) NOT NULL,
  release_year INT NOT NULL,
  runtime INT NOT NULL DEFAULT 100,
  director VARCHAR(255) NOT NULL DEFAULT '',
  cast_list TEXT NOT NULL,
  plot TEXT NOT NULL,
  poster_url VARCHAR(500) NOT NULL DEFAULT '',
  trailer_id VARCHAR(100) NOT NULL DEFAULT '',
  trending TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_title (title),
  INDEX idx_genre (genre),
  INDEX idx_release_year (release_year),
  INDEX idx_trending (trending)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- Table: reviews
-- =============================================
CREATE TABLE reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  movie_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  rating DECIMAL(3,1) NOT NULL CHECK (rating >= 1.0 AND rating <= 10.0),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_review (movie_id, user_id),
  INDEX idx_movie_id (movie_id),
  INDEX idx_user_id (user_id),
  INDEX idx_rating (rating),
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- Table: watchlist
-- =============================================
CREATE TABLE watchlist (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  movie_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_watchlist (user_id, movie_id),
  INDEX idx_user_id (user_id),
  INDEX idx_movie_id (movie_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- Insert: Default Users
-- NOTE: These are demonstration hashes generated with password_hash() in PHP.
-- Default admin: admin@cinematch.com / admin123
-- Default user:  hsu@gmail.com / user123
-- (Hashes below are for "password" - users should change via login/register flow
--  which properly generates PHP password_hash output.)
-- To generate correct hashes, use PHP: echo password_hash('admin123', PASSWORD_DEFAULT);
-- For the demo, register through the UI to get proper hashes stored.
-- =============================================
INSERT INTO users (id, username, email, password, role, banned) VALUES
(1, 'admin', 'admin@cinematch.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 0),
(2, 'hsu', 'hsu@gmail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user', 0);

-- =============================================
-- Insert: 22 Movies Catalogue
-- =============================================
INSERT INTO movies (title, genre, release_year, runtime, director, cast_list, plot, poster_url, trailer_id, trending) VALUES
('Inception', 'Science Fiction', 2010, 148, 'Christopher Nolan', 'Leonardo DiCaprio, Joseph Gordon-Levitt, Elliot Page, Tom Hardy, Ken Watanabe', 'A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O., but his tragic past may doom the project and his team to disaster.', 'https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg', 'YoHD9XEInc0', 1),
('The Dark Knight', 'Action', 2008, 152, 'Christopher Nolan', 'Christian Bale, Heath Ledger, Aaron Eckhart, Michael Caine, Maggie Gyllenhaal', 'When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.', 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg', 'EXeTwQWrcwY', 1),
('Interstellar', 'Science Fiction', 2014, 169, 'Christopher Nolan', 'Matthew McConaughey, Anne Hathaway, Jessica Chastain, Michael Caine, Matt Damon', 'A team of explorers travel through a wormhole in space in an attempt to ensure humanity survival as Earth faces an environmental catastrophe.', 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg', 'zSWdZVtXT7E', 1),
('The Matrix', 'Science Fiction', 1999, 136, 'The Wachowskis', 'Keanu Reeves, Laurence Fishburne, Carrie-Anne Moss, Hugo Weaving, Joe Pantoliano', 'A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers.', 'https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg', 'vKQi3bBA1y8', 0),
('Parasite', 'Thriller', 2019, 132, 'Bong Joon-ho', 'Song Kang-ho, Lee Sun-kyun, Cho Yeo-jeong, Choi Woo-shik, Park So-dam', 'Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.', 'https://image.tmdb.org/t/p/w500/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg', '5xH0HfJHsaY', 1),
('Spirited Away', 'Animation', 2001, 125, 'Hayao Miyazaki', 'Rumi Hiiragi, Miyu Irino, Mari Natsuki, Takeshi Naito, Yasuko Sawaguchi', 'During her family move to the suburbs, a sullen 10-year-old girl wanders into a world ruled by gods, witches, and spirits, and where humans are changed into beasts.', 'https://image.tmdb.org/t/p/w500/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg', 'ByXuk9QqQkk', 0),
('Whiplash', 'Drama', 2014, 106, 'Damien Chazelle', 'Miles Teller, J.K. Simmons, Paul Reiser, Melissa Benoist, Austin Stowell', 'A promising young drummer enrolls at a cut-throat music conservatory where his dreams of greatness are mentored by an instructor who will stop at nothing to realize a student potential.', 'https://image.tmdb.org/t/p/w500/7fn624j5lj3xTme2SgiLCeuedmO.jpg', '7d_jQycdQGo', 0),
('Get Out', 'Horror', 2017, 104, 'Jordan Peele', 'Daniel Kaluuya, Allison Williams, Bradley Whitford, Catherine Keener, Lil Rel Howery', 'A young African-American visits his white girlfriend parents for the weekend, where his simmering uneasiness about their reception of him eventually reaches a boiling point.', 'https://image.tmdb.org/t/p/w500/tFXcEccSQMf3lfhfXKSUa9Kcia0.jpg', 'DzfpyUB60YY', 0),
('Dune', 'Science Fiction', 2021, 155, 'Denis Villeneuve', 'Timothee Chalamet, Rebecca Ferguson, Oscar Isaac, Josh Brolin, Stellan Skarsgard', 'Feature adaptation of Frank Herbert science fiction novel about the son of a noble family entrusted with the protection of the most valuable asset in the galaxy.', 'https://image.tmdb.org/t/p/w500/d5NXSklXo0qyIYkgV94XAgMIckC.jpg', '8g18jFHCLXk', 1),
('La La Land', 'Romance', 2016, 128, 'Damien Chazelle', 'Ryan Gosling, Emma Stone, John Legend, Rosemarie DeWitt, Finn Wittrock', 'While navigating their careers in Los Angeles, a pianist and an actress fall in love while attempting to reconcile their aspirations for the future.', 'https://image.tmdb.org/t/p/w500/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg', '0pdqf4P9MB8', 0),
('Everything Everywhere All at Once', 'Adventure', 2022, 139, 'Daniel Kwan, Daniel Scheinert', 'Michelle Yeoh, Ke Huy Quan, Jamie Lee Curtis, Stephanie Hsu, James Hong', 'A middle-aged Chinese immigrant is swept up into an insane adventure in which she alone can save existence by exploring other universes and connecting with the lives she could have led.', 'https://image.tmdb.org/t/p/w500/w3LxiVYdWWRvEVdn5RYq6jIqkb1.jpg', 'wxN1T1uxQ2g', 1),
('Mad Max: Fury Road', 'Action', 2015, 120, 'George Miller', 'Tom Hardy, Charlize Theron, Nicholas Hoult, Hugh Keays-Byrne, Rosie Huntington-Whiteley', 'In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler in search for her homeland with the aid of a group of female prisoners, a psychotic worshiper, and a drifter named Max.', 'https://image.tmdb.org/t/p/w500/hA2ple9k5kgha5X6k15j3V13hZy.jpg', 'hEJnMQG9ev8', 0),
('The Shawshank Redemption', 'Drama', 1994, 142, 'Frank Darabont', 'Tim Robbins, Morgan Freeman, Bob Gunton, William Sadler, Clancy Brown', 'Two imprisoned men bond over a number of years, finding solace and eventual redemption through acts of common decency.', 'https://image.tmdb.org/t/p/w500/q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg', '6hB3S9bIaco', 1),
('Pulp Fiction', 'Crime', 1994, 154, 'Quentin Tarantino', 'John Travolta, Uma Thurman, Samuel L. Jackson, Bruce Willis, Ving Rhames', 'The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.', 'https://image.tmdb.org/t/p/w500/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg', 's7EdQ4FqbhY', 0),
('Fight Club', 'Drama', 1999, 139, 'David Fincher', 'Brad Pitt, Edward Norton, Helena Bonham Carter, Meat Loaf, Jared Leto', 'An insomniac office worker and a devil-may-care soap maker form an underground fight club that evolves into much more.', 'https://image.tmdb.org/t/p/w500/bptfVGEQuv6vDTIMVCHjJ9Dz8PX.jpg', 'qtRKdVHc-cE', 0),
('Forrest Gump', 'Drama', 1994, 142, 'Robert Zemeckis', 'Tom Hanks, Robin Wright, Gary Sinise, Mykelti Williamson, Sally Field', 'The presidencies of Kennedy and Johnson, the Vietnam War, the Watergate scandal and other historical events unfold from the perspective of an Alabama man with an IQ of 75.', 'https://image.tmdb.org/t/p/w500/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg', 'bLvqoHBptjg', 0),
('The Godfather', 'Crime', 1972, 175, 'Francis Ford Coppola', 'Marlon Brando, Al Pacino, James Caan, Richard S. Castellano, Robert Duvall', 'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.', 'https://image.tmdb.org/t/p/w500/3bhkrj58Vtu7enYsRolD1fZdja1.jpg', 'sY1S34973zA', 1),
('Avengers: Endgame', 'Action', 2019, 181, 'Anthony Russo, Joe Russo', 'Robert Downey Jr., Chris Evans, Mark Ruffalo, Chris Hemsworth, Scarlett Johansson', 'After the devastating events of Infinity War, the Avengers assemble once more in order to reverse Thanos actions and restore balance to the universe.', 'https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg', 'TcMBFSGVi1c', 1),
('Blade Runner 2049', 'Science Fiction', 2017, 164, 'Denis Villeneuve', 'Ryan Gosling, Harrison Ford, Ana de Armas, Sylvia Hoeks, Robin Wright', 'Young Blade Runner K discovery of a long-buried secret leads him to track down former Blade Runner Rick Deckard, who been missing for thirty years.', 'https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg', 'gCcx85zbxz4', 0),
('Arrival', 'Science Fiction', 2016, 116, 'Denis Villeneuve', 'Amy Adams, Jeremy Renner, Forest Whitaker, Michael Stuhlbarg, Tzi Ma', 'A linguist works with the military to communicate with alien lifeforms after twelve mysterious spacecraft appear around the world.', 'https://image.tmdb.org/t/p/w500/x2FJsf1ElTMdF1tM12hwvHGw2MX.jpg', 'tFMo3UJ4B4g', 0),
('The Godfather Part II', 'Crime', 1974, 202, 'Francis Ford Coppola', 'Al Pacino, Robert De Niro, Robert Duvall, Diane Keaton, John Cazale', 'The early life and career of Vito Corleone in 1920s New York City is portrayed, while his son, Michael, expands and tightens his grip on the family crime syndicate.', 'https://image.tmdb.org/t/p/w500/3V4kLQg0kSqPLctI5ziYWabAZYF.jpg', 'qJr92K_hKl0', 0),
('Goodfellas', 'Crime', 1990, 146, 'Martin Scorsese', 'Robert De Niro, Ray Liotta, Joe Pesci, Lorraine Bracco, Paul Sorvino', 'The story of Henry Hill and his life in the mob, covering his relationship with his wife Karen Hill and his mob partners Jimmy Conway and Tommy DeVito in the Italian-American crime syndicate.', 'https://image.tmdb.org/t/p/w500/aKuFiK1G1a07WKAoGaYJa5A2p5f.jpg', '2ilzidi_J8Q', 0);
