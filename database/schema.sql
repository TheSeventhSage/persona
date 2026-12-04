-- PERSONA database schema
-- MySQL 8+ or MariaDB 10.6+, InnoDB, utf8mb4, UTC

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name            VARCHAR(120) NOT NULL,
  email           VARCHAR(255) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  timezone        VARCHAR(60)  NOT NULL DEFAULT 'UTC',
  stage           ENUM('pledge','intake','test','assessment','foundation','gate','main') NOT NULL DEFAULT 'pledge',
  pledged_at      DATETIME,
  life_facts      JSON,
  window_start    TIME,
  window_end      TIME,
  theme           VARCHAR(20)  NOT NULL DEFAULT 'premium',
  mode            VARCHAR(10)  NOT NULL DEFAULT 'auto',
  settled_through DATE,
  next_event_at   DATETIME,
  rev             INT UNSIGNED NOT NULL DEFAULT 0,
  notice          TEXT,
  role_model_key  VARCHAR(60),
  committed_at    DATETIME,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY email (email),
  KEY next_event_at (next_event_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  CHAR(64)     NOT NULL,
  expires_at  DATETIME     NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY token_hash (token_hash),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS intake (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  areas       JSON,
  claims      JSON,
  triggers    JSON,
  locked_at   DATETIME,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS if_then_plans (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  trigger_key VARCHAR(60)  NOT NULL,
  plan        TEXT         NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS phases (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  type        ENUM('test','foundation','main') NOT NULL,
  stage_index TINYINT UNSIGNED,
  start_date  DATE         NOT NULL,
  length_days SMALLINT UNSIGNED,
  profile     VARCHAR(30),
  goal        TEXT,
  exit_rule   JSON,
  status      ENUM('active','complete','extended') NOT NULL DEFAULT 'active',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS milestones (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  phase_id      INT UNSIGNED NOT NULL,
  catalog_key   VARCHAR(60),
  title         VARCHAR(200) NOT NULL,
  area          VARCHAR(30)  NOT NULL,
  type          ENUM('quantity','time','yesno','linecount') NOT NULL,
  target        DECIMAL(10,2) NOT NULL,
  unit          VARCHAR(40)  NOT NULL,
  proof_type    VARCHAR(100),
  detail_fields JSON,
  min_target    DECIMAL(10,2),
  min_unit      VARCHAR(40),
  planned_time  TIME,
  is_minimum    TINYINT(1)   NOT NULL DEFAULT 0,
  sort          TINYINT UNSIGNED NOT NULL DEFAULT 0,
  active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  KEY phase_id (phase_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS phase_stats (
  phase_id              INT UNSIGNED NOT NULL,
  days_closed           SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  score_sum             DECIMAL(10,4) NOT NULL DEFAULT 0,
  per_milestone         JSON,
  trust_counts          JSON,
  excuse_counts         JSON,
  predictions_yes       SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  predictions_yes_kept  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (phase_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS predictions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  day           DATE         NOT NULL,
  milestone_id  INT UNSIGNED NOT NULL,
  prediction    ENUM('yes','maybe','no') NOT NULL,
  planned_time  TIME,
  locked_at     DATETIME,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY user_day_milestone (user_id, day, milestone_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS focus_sessions (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  day             DATE         NOT NULL,
  milestone_id    INT UNSIGNED NOT NULL,
  started_at      DATETIME     NOT NULL,
  ended_at        DATETIME,
  active_seconds  INT UNSIGNED NOT NULL DEFAULT 0,
  paused_seconds  INT UNSIGNED NOT NULL DEFAULT 0,
  client_id       CHAR(36)     NOT NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY user_client (user_id, client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS entries (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  day           DATE         NOT NULL,
  item_key      VARCHAR(80)  NOT NULL,
  amount        JSON,
  level         ENUM('missed','partly','done','did_more') NOT NULL DEFAULT 'missed',
  score         DECIMAL(5,4) NOT NULL DEFAULT 0,
  proof         JSON,
  proof_quality ENUM('verified','self_reported','flagged') NOT NULL DEFAULT 'flagged',
  trust         ENUM('verified','self_reported','flagged') NOT NULL DEFAULT 'flagged',
  auto          TINYINT(1)   NOT NULL DEFAULT 0,
  synced_late   TINYINT(1)   NOT NULL DEFAULT 0,
  edits         TINYINT UNSIGNED NOT NULL DEFAULT 0,
  logged_at     DATETIME,
  client_at     DATETIME,
  client_id     CHAR(36)     NOT NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_day (user_id, day),
  UNIQUE KEY user_client (user_id, client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS entry_history (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  entry_id    INT UNSIGNED NOT NULL,
  previous    JSON         NOT NULL,
  replaced_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY entry_id (entry_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS excuses (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  day         DATE         NOT NULL,
  item_key    VARCHAR(80)  NOT NULL,
  trigger_key VARCHAR(60)  NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS days (
  user_id         INT UNSIGNED NOT NULL,
  day             DATE         NOT NULL,
  verdict         ENUM('exceeded','complete','partial','weak','missed') NOT NULL DEFAULT 'missed',
  score           DECIMAL(5,4) NOT NULL DEFAULT 0,
  trust_verified  DECIMAL(5,4) NOT NULL DEFAULT 0,
  trust_self      DECIMAL(5,4) NOT NULL DEFAULT 0,
  trust_flagged   DECIMAL(5,4) NOT NULL DEFAULT 0,
  auto            TINYINT(1)   NOT NULL DEFAULT 0,
  closed_at       DATETIME     NOT NULL,
  PRIMARY KEY (user_id, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS assessments (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  phase_id    INT UNSIGNED NOT NULL,
  report      JSON         NOT NULL,
  profile     VARCHAR(30)  NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS protocols (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  min_versions    JSON,
  trigger_change  TEXT,
  accepted_at     DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS jobs (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type          VARCHAR(60)  NOT NULL,
  payload       JSON         NOT NULL,
  run_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until  DATETIME,
  last_error    TEXT,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY run_locked (run_at, locked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  endpoint_hash CHAR(64)     NOT NULL,
  endpoint      TEXT         NOT NULL,
  p256dh        TEXT         NOT NULL,
  auth          TEXT         NOT NULL,
  last_ok_at    DATETIME,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY endpoint_hash (endpoint_hash),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications_sent (
  user_id     INT UNSIGNED NOT NULL,
  day         DATE         NOT NULL,
  kind        VARCHAR(60)  NOT NULL,
  sent_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, day, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rate_limits (
  `key`        VARCHAR(100) NOT NULL,
  window_start DATETIME     NOT NULL,
  count        SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Agent tables
CREATE TABLE IF NOT EXISTS agent_messages (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  role        ENUM('user','agent') NOT NULL,
  body        TEXT         NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS proposals (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  source      ENUM('agent','review','system') NOT NULL,
  kind        VARCHAR(40)  NOT NULL,
  details     JSON         NOT NULL,
  reason      TEXT,
  status      ENUM('open','accepted','declined','expired') NOT NULL DEFAULT 'open',
  decided_at  DATETIME,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS programs (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  kind        VARCHAR(30)  NOT NULL DEFAULT 'rejuvenation',
  start_date  DATE         NOT NULL,
  length_days TINYINT UNSIGNED NOT NULL DEFAULT 7,
  logged_days TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status      ENUM('active','complete','cancelled') NOT NULL DEFAULT 'active',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS slip_answers (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  day         DATE         NOT NULL,
  answer      TEXT         NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gate and main plan tables
CREATE TABLE IF NOT EXISTS tasks (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  day           DATE         NOT NULL,
  title         VARCHAR(200) NOT NULL,
  area          VARCHAR(30),
  outside_focus TINYINT(1)   NOT NULL DEFAULT 0,
  done          TINYINT(1)   NOT NULL DEFAULT 0,
  proof         JSON,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_day (user_id, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  week_start  DATE         NOT NULL,
  scorecard   JSON         NOT NULL,
  proposal    JSON,
  decision    ENUM('accepted','declined','none') NOT NULL DEFAULT 'none',
  decided_at  DATETIME,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
