-- Alien Stage: Survivors - banco MySQL completo (estrutura + cadastros do banco antigo)
-- Rode o arquivo inteiro no MySQL Workbench (raio com cursor / Ctrl+Shift+Enter). Pode rodar de novo sem duplicar nada.

CREATE DATABASE IF NOT EXISTS alienstage CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE alienstage;

CREATE TABLE IF NOT EXISTS characters (
  id     VARCHAR(32) NOT NULL PRIMARY KEY,
  name   VARCHAR(64) NOT NULL,
  weapon VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS maps (
  id    VARCHAR(32) NOT NULL PRIMARY KEY,
  name  VARCHAR(64) NOT NULL,
  color VARCHAR(7)  NOT NULL,
  CHECK (color REGEXP '^#[0-9a-fA-F]{6}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS combo_defs (
  id VARCHAR(32) NOT NULL PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS combo_members (
  combo_id VARCHAR(32) NOT NULL,
  char_id  VARCHAR(32) NOT NULL,
  PRIMARY KEY (combo_id, char_id),
  FOREIGN KEY (combo_id) REFERENCES combo_defs(id)  ON DELETE CASCADE,
  FOREIGN KEY (char_id)  REFERENCES characters(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS progress (
  user_id    INT NOT NULL PRIMARY KEY,
  shards     INT DEFAULT 0 CHECK (shards     BETWEEN 0 AND 999999),
  best_time  INT DEFAULT 0 CHECK (best_time  BETWEEN 0 AND 86400),
  best_kills INT DEFAULT 0 CHECK (best_kills BETWEEN 0 AND 999999),
  runs       INT DEFAULT 0 CHECK (runs       BETWEEN 0 AND 999999),
  up_dmg     INT DEFAULT 0 CHECK (up_dmg     BETWEEN 0 AND 10),
  up_hp      INT DEFAULT 0 CHECK (up_hp      BETWEEN 0 AND 10),
  up_spd     INT DEFAULT 0 CHECK (up_spd     BETWEEN 0 AND 10),
  KEY idx_progress_ranking (best_time),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS combos (
  user_id  INT NOT NULL,
  combo_id VARCHAR(32) NOT NULL,
  found_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  uses     INT DEFAULT 0 CHECK (uses >= 0),
  PRIMARY KEY (user_id, combo_id),
  KEY idx_combos_combo (combo_id),
  FOREIGN KEY (user_id)  REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (combo_id) REFERENCES combo_defs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS boss_kills (
  user_id  INT NOT NULL,
  boss_id  VARCHAR(32) NOT NULL,
  kills    INT DEFAULT 0 CHECK (kills >= 0),
  first_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, boss_id),
  KEY idx_boss_kills_boss (boss_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (boss_id) REFERENCES maps(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tarot (
  user_id     INT NOT NULL,
  card_id     VARCHAR(32) NOT NULL,
  progress    DOUBLE DEFAULT 0 CHECK (progress >= 0),
  unlocked    INT DEFAULT 0 CHECK (unlocked IN (0, 1)),
  tier        INT DEFAULT 0 CHECK (tier BETWEEN 0 AND 3),
  unlocked_at DATETIME NULL,
  PRIMARY KEY (user_id, card_id),
  KEY idx_tarot_card (card_id),
  FOREIGN KEY (user_id) REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (card_id) REFERENCES characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS upgrades (
  user_id INT NOT NULL,
  up_key  VARCHAR(32) NOT NULL,
  level   INT DEFAULT 0 CHECK (level BETWEEN 0 AND 10),
  PRIMARY KEY (user_id, up_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS missions (
  user_id    INT NOT NULL,
  mission_id VARCHAR(64) NOT NULL,
  progress   INT DEFAULT 0 CHECK (progress >= 0),
  flags      INT DEFAULT 0 CHECK (flags >= 0),
  done       INT DEFAULT 0 CHECK (done IN (0, 1)),
  done_at    DATETIME NULL,
  PRIMARY KEY (user_id, mission_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS char_stats (
  user_id INT NOT NULL,
  char_id VARCHAR(32) NOT NULL,
  runs    INT DEFAULT 0 CHECK (runs >= 0),
  kills   INT DEFAULT 0 CHECK (kills >= 0),
  seconds INT DEFAULT 0 CHECK (seconds >= 0),
  PRIMARY KEY (user_id, char_id),
  FOREIGN KEY (user_id) REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (char_id) REFERENCES characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  token      VARCHAR(128) NOT NULL PRIMARY KEY,
  user_id    INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE OR REPLACE VIEW v_ranking AS
  SELECT u.username, p.best_time, p.best_kills
  FROM progress p JOIN users u ON u.id = p.user_id
  WHERE p.best_time > 0
  ORDER BY p.best_time DESC
  LIMIT 10;

INSERT IGNORE INTO characters (id, name, weapon) VALUES
  ('sua',     'Sua',     'Notas de Clematis'),
  ('mizi',    'Mizi',    'Brilho de Estrela'),
  ('till',    'Till',    'Guitarra Holográfica'),
  ('luka',    'Luka',    'Violino de Cristal'),
  ('ivan',    'Ivan',    'Lâmina Sombria'),
  ('hyuna',   'Hyuna',   'Pistola da Rebelião');

INSERT IGNORE INTO maps (id, name, color) VALUES
  ('clementis',   'My Clementis',      '#ff4fa8'),
  ('blinkgone',   'Blink Gone',        '#2aa0ff'),
  ('blacksorrow', 'Black Sorrow',      '#c9ced6'),
  ('ruler',       'Ruler of My Heart', '#e8dcc0'),
  ('cure',        'Cure',              '#6fe0f0'),
  ('karma',       'Karma',             '#ff5a2a'),
  ('unknown',     'Unknown',           '#38e0d0');

INSERT IGNORE INTO combo_defs (id) VALUES
  ('hyuna_luka'), ('mizi_sua'), ('till_ivan'), ('hyuna_mizi'), ('till_luka');

INSERT IGNORE INTO combo_members (combo_id, char_id) VALUES
  ('hyuna_luka','hyuna'), ('hyuna_luka','luka'),
  ('mizi_sua',  'mizi'),  ('mizi_sua',  'sua'),
  ('till_ivan', 'till'),  ('till_ivan', 'ivan'),
  ('hyuna_mizi','hyuna'), ('hyuna_mizi','mizi'),
  ('till_luka', 'till'),  ('till_luka', 'luka');

-- ───────── CADASTROS E PROGRESSO DO BANCO ANTIGO (SQLite) ─────────
INSERT IGNORE INTO users (id, username, password_hash, created_at) VALUES
  (1, 'laryssacamilo', '$2y$10$ebYCk7QpuHUQdtGxTGGrPepyfJFr.Ap6HldtEEinZ9Vk6Qt3ETdE2', '2026-11-05 22:35:46'),
  (2, 'andre', '$2y$10$s9OM9Wj0UjDz8Z.HGB.gSuyRr2f69K4mJjt4aGkU.OgKG7kO.uica', '2026-11-05 23:12:24'),
  (3, 'paulo', '$2y$10$dBp241jW7f3i0bjeVZ7UauyY5GWAYjGOZOF.FuWlmBeAsvdx4ksGi', '2026-11-05 23:12:41'),
  (10000, 'teste', 'pbkdf2$200000$e4a18254b080b0fba3bd0640302ad7b3$33486b5ab2b54e6ac783059e0fb8d7f8f32cc6390c4de9d3482bad19b7ec6ae5', '2026-11-17 22:41:26');

INSERT IGNORE INTO progress (user_id, shards, best_time, best_kills, runs, up_dmg, up_hp, up_spd) VALUES
  (1, 1851, 596, 1607, 10, 6, 3, 6),
  (2, 0, 0, 0, 0, 0, 0, 0),
  (3, 0, 0, 0, 0, 0, 0, 0),
  (10000, 999999, 0, 0, 50, 10, 10, 10);

INSERT IGNORE INTO combos (user_id, combo_id, found_at, uses) VALUES
  (1, 'hyuna_mizi', '2026-11-10 23:50:49', 4),
  (1, 'mizi_sua', '2026-11-10 23:53:53', 4),
  (1, 'till_luka', '2026-11-10 23:58:46', 9),
  (1, 'till_ivan', '2026-11-11 00:09:59', 10),
  (10000, 'hyuna_luka', '2026-11-17 22:41:26', 10),
  (10000, 'mizi_sua', '2026-11-17 22:41:26', 10),
  (10000, 'till_ivan', '2026-11-17 22:41:26', 10),
  (10000, 'hyuna_mizi', '2026-11-17 22:41:26', 10),
  (10000, 'till_luka', '2026-11-17 22:41:26', 10);

INSERT IGNORE INTO boss_kills (user_id, boss_id, kills, first_at) VALUES
  (1, 'clementis', 2, '2026-11-10 23:15:05'),
  (1, 'ruler', 3, '2026-11-10 23:50:47'),
  (1, 'cure', 3, '2026-11-11 00:00:00'),
  (1, 'blacksorrow', 3, '2026-11-11 00:11:07'),
  (1, 'blinkgone', 3, '2026-11-11 17:39:06'),
  (1, 'unknown', 3, '2026-11-11 17:48:57'),
  (10000, 'clementis', 3, '2026-11-17 22:41:26'),
  (10000, 'blinkgone', 3, '2026-11-17 22:41:26'),
  (10000, 'blacksorrow', 3, '2026-11-17 22:41:26'),
  (10000, 'ruler', 3, '2026-11-17 22:41:26'),
  (10000, 'cure', 3, '2026-11-17 22:41:26'),
  (10000, 'karma', 3, '2026-11-17 22:41:26'),
  (10000, 'unknown', 3, '2026-11-17 22:41:26');

INSERT IGNORE INTO tarot (user_id, card_id, progress, unlocked, tier, unlocked_at) VALUES
  (1, 'mizi', 300.0, 1, 2, '2026-11-10 23:15:07'),
  (1, 'ivan', 6.0, 1, 3, '2026-11-11 00:10:18'),
  (1, 'till', 40.0, 1, 0, '2026-11-11 00:03:26'),
  (10000, 'sua', 8.0, 1, 3, '2026-11-17 22:41:26'),
  (10000, 'mizi', 300.0, 1, 3, '2026-11-17 22:41:26'),
  (10000, 'till', 40.0, 1, 3, '2026-11-17 22:41:26'),
  (10000, 'luka', 30.0, 1, 3, '2026-11-17 22:41:26'),
  (10000, 'ivan', 6.0, 1, 3, '2026-11-17 22:41:26'),
  (10000, 'hyuna', 6.0, 1, 3, '2026-11-17 22:41:26');

INSERT IGNORE INTO upgrades (user_id, up_key, level) VALUES
  (1, 'atk', 0),
  (1, 'crit', 0),
  (1, 'arm', 0),
  (1, 'reg', 0),
  (1, 'mag', 0),
  (1, 'xp', 0),
  (1, 'cd', 0),
  (1, 'dsh', 0),
  (1, 'lot', 0),
  (10000, 'atk', 10),
  (10000, 'crit', 10),
  (10000, 'arm', 10),
  (10000, 'reg', 10),
  (10000, 'mag', 10),
  (10000, 'xp', 10),
  (10000, 'cd', 10),
  (10000, 'dsh', 10),
  (10000, 'lot', 10);

INSERT IGNORE INTO missions (user_id, mission_id, progress, flags, done, done_at) VALUES
  (1, 'special_ivan', 22, 0, 1, '2026-11-11 00:15:56'),
  (1, 'kills_mizi_clementis', 500, 0, 1, '2026-11-10 23:16:48'),
  (1, 'boss_clementis', 1, 1, 0, NULL),
  (1, 'boss_ruler', 3, 7, 1, '2026-11-10 23:57:13'),
  (1, 'boss_cure', 3, 7, 1, '2026-11-11 00:08:29'),
  (1, 'boss_blacksorrow', 3, 7, 1, '2026-11-11 00:16:02'),
  (1, 'boss_blinkgone', 3, 7, 1, '2026-11-11 17:45:47'),
  (1, 'boss_unknown', 3, 7, 1, '2026-11-11 17:54:24'),
  (10000, 'boss_clementis', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_blinkgone', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_blacksorrow', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_ruler', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_karma', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_unknown', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'boss_cure', 3, 7, 1, '2026-11-17 22:41:26'),
  (10000, 'kills_mizi_clementis', 500, 0, 1, '2026-11-17 22:41:26'),
  (10000, 'dash_hyuna', 67, 0, 1, '2026-11-17 22:41:26'),
  (10000, 'special_ivan', 22, 0, 1, '2026-11-17 22:41:26');

INSERT IGNORE INTO char_stats (user_id, char_id, runs, kills, seconds) VALUES
  (1, 'ivan', 5, 4334, 1342),
  (1, 'mizi', 2, 1828, 789),
  (1, 'till', 1, 1409, 596),
  (10000, 'sua', 50, 99999, 36000),
  (10000, 'mizi', 50, 99999, 36000),
  (10000, 'till', 50, 99999, 36000),
  (10000, 'luka', 50, 99999, 36000),
  (10000, 'ivan', 50, 99999, 36000),
  (10000, 'hyuna', 50, 99999, 36000);

