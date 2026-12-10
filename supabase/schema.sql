-- TakaConnect PostgreSQL Schema + Row-Level Security (RLS)
-- Compatible with PostgreSQL 15+ / Supabase

CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  demo_key TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'household' CHECK (role IN ('household', 'collector', 'recycler', 'admin')),
  area TEXT NOT NULL DEFAULT 'Wandegeya',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'lg')),
  points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recyclers (
  id SERIAL PRIMARY KEY,
  owner_profile_id INTEGER REFERENCES profiles(id),
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  phone_whatsapp TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  hours TEXT NOT NULL DEFAULT 'Mon–Sat, 8:00 AM – 6:00 PM',
  description TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS materials (
  id SERIAL PRIMARY KEY,
  recycler_id INTEGER NOT NULL REFERENCES recyclers(id) ON DELETE CASCADE,
  waste_type TEXT NOT NULL,
  price_per_kg_ugx INTEGER NOT NULL,
  min_kg INTEGER NOT NULL DEFAULT 2,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pickup_requests (
  id SERIAL PRIMARY KEY,
  household_id INTEGER NOT NULL REFERENCES profiles(id),
  waste_type TEXT NOT NULL,
  estimated_kg DOUBLE PRECISION NOT NULL,
  photo_url TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL,
  parish_note TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  preferred_time TEXT NOT NULL,
  is_sorted BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'collected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pickups (
  id SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL UNIQUE REFERENCES pickup_requests(id) ON DELETE CASCADE,
  collector_id INTEGER NOT NULL REFERENCES profiles(id),
  recycler_id INTEGER REFERENCES recyclers(id),
  actual_kg DOUBLE PRECISION,
  sorted_verified BOOLEAN NOT NULL DEFAULT TRUE,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  collector_notes TEXT NOT NULL DEFAULT '',
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  collected_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS points_ledger (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  category TEXT NOT NULL,
  reference_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lessons (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  waste_type TEXT NOT NULL,
  title TEXT NOT NULL,
  title_lg TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  dos_json TEXT NOT NULL,
  donts_json TEXT NOT NULL,
  where_it_goes TEXT NOT NULL,
  points_reward INTEGER NOT NULL DEFAULT 25,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id SERIAL PRIMARY KEY,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  points_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS badges (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  min_points INTEGER NOT NULL,
  icon_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_completions (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS reward_redemptions (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  perk_id TEXT NOT NULL,
  perk_title TEXT NOT NULL,
  points_spent INTEGER NOT NULL,
  voucher_code TEXT NOT NULL,
  recipient_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'issued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE recyclers ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickups ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (auth.uid() mapped to profiles.uid)
CREATE POLICY profiles_read_own_or_public ON profiles FOR SELECT USING (true);
CREATE POLICY profiles_update_own ON profiles FOR UPDATE USING (uid = current_setting('request.jwt.claim.sub', true));

CREATE POLICY pickup_requests_read ON pickup_requests FOR SELECT USING (true);
CREATE POLICY pickup_requests_insert_own ON pickup_requests FOR INSERT
  WITH CHECK (household_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));

CREATE POLICY pickups_read ON pickups FOR SELECT USING (true);
CREATE POLICY pickups_collector_write ON pickups FOR ALL
  USING (collector_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));

CREATE POLICY recyclers_read ON recyclers FOR SELECT USING (true);
CREATE POLICY materials_read ON materials FOR SELECT USING (true);
CREATE POLICY lessons_read ON lessons FOR SELECT USING (true);
CREATE POLICY quiz_questions_read ON quiz_questions FOR SELECT USING (true);
CREATE POLICY badges_read ON badges FOR SELECT USING (true);

CREATE POLICY ledger_read_own ON points_ledger FOR SELECT
  USING (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));
CREATE POLICY quiz_completions_own ON quiz_completions FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));
CREATE POLICY redemptions_own ON reward_redemptions FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));

-- Kasa AI Assistant tables & strict user-scoped RLS policies
CREATE TABLE IF NOT EXISTS chat_sessions (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'household',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'lg')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
  content TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'lg')),
  action_route TEXT NOT NULL DEFAULT '',
  action_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_analytics (
  id SERIAL PRIMARY KEY,
  normalized_question TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'guest',
  language TEXT NOT NULL DEFAULT 'en',
  screen TEXT NOT NULL DEFAULT 'pickups',
  answered BOOLEAN NOT NULL DEFAULT TRUE,
  topic TEXT NOT NULL DEFAULT 'general',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY chat_sessions_own ON chat_sessions FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)))
  WITH CHECK (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));

CREATE POLICY chat_messages_own ON chat_messages FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)))
  WITH CHECK (profile_id IN (SELECT id FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true)));

CREATE POLICY chat_analytics_admin_read ON chat_analytics FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE uid = current_setting('request.jwt.claim.sub', true) AND role = 'admin'));
