-- ============================================
-- GRE PREP PLATFORM - SUPABASE SCHEMA
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- USERS (extends Supabase auth.users)
-- ============================================
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    target_gre_date DATE,
    target_verbal INT DEFAULT 160,
    target_quant INT DEFAULT 165,
    target_total INT DEFAULT 325,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- ============================================
-- QUESTION BANK
-- ============================================
CREATE TABLE public.questions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    section TEXT NOT NULL CHECK (section IN ('verbal', 'quant', 'writing')),
    type TEXT NOT NULL CHECK (type IN (
        'text_completion', 'sentence_equivalence', 'reading_comprehension',
        'quantitative_comparison', 'multiple_choice', 'numeric_entry',
        'issue_essay', 'argument_essay'
    )),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    topic TEXT, -- e.g., 'algebra', 'geometry', 'vocab', 'percentages'
    subtopic TEXT, -- e.g., 'quadratic_equations', 'circle_properties'
    prompt TEXT NOT NULL, -- question text / passage
    options JSONB, -- for MCQ: ["A", "B", "C", "D", "E"]
    correct_answer JSONB NOT NULL, -- single value or array for multi-select
    explanation TEXT,
    source TEXT, -- 'ets', 'manhattan', 'magoosh', 'custom'
    tags TEXT[], -- for filtering
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_questions_section ON public.questions(section);
CREATE INDEX idx_questions_type ON public.questions(type);
CREATE INDEX idx_questions_difficulty ON public.questions(difficulty);
CREATE INDEX idx_questions_topic ON public.questions(topic);
CREATE INDEX idx_questions_tags ON public.questions USING GIN(tags);

-- RLS
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can view questions
CREATE POLICY "Authenticated users can view questions" ON public.questions
    FOR SELECT USING (auth.role() = 'authenticated');

-- Only admins can insert/update/delete (we'll use service role for admin)
-- For simplicity, we'll manage via service role key

-- ============================================
-- TEST DEFINITIONS
-- ============================================
CREATE TABLE public.tests (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    test_type TEXT NOT NULL CHECK (test_type IN ('diagnostic', 'full_mock', 'section_drill', 'topic_drill', 'vocab_set')),
    section TEXT CHECK (section IN ('verbal', 'quant', 'writing', 'mixed')),
    time_limit_minutes INT, -- null = untimed
    question_ids UUID[] NOT NULL, -- ordered array of question IDs
    passing_score INT, -- optional threshold
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active tests" ON public.tests
    FOR SELECT USING (auth.role() = 'authenticated' AND is_active = TRUE);

-- ============================================
-- TEST ATTEMPTS
-- ============================================
CREATE TABLE public.test_attempts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    test_id UUID REFERENCES public.tests(id) ON DELETE CASCADE NOT NULL,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    time_spent_seconds INT,
    status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
    -- Scores
    verbal_correct INT DEFAULT 0,
    verbal_total INT DEFAULT 0,
    quant_correct INT DEFAULT 0,
    quant_total INT DEFAULT 0,
    writing_score NUMERIC(2,1), -- 0.0 to 6.0
    total_score INT, -- verbal + quant (260-340)
    -- Per-question results
    answers JSONB DEFAULT '[]'::jsonb, -- [{"question_id": "...", "user_answer": "...", "correct": true, "time_seconds": 45}, ...]
    -- Analytics
    weak_topics TEXT[],
    strong_topics TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_test_attempts_user ON public.test_attempts(user_id);
CREATE INDEX idx_test_attempts_test ON public.test_attempts(test_id);
CREATE INDEX idx_test_attempts_completed ON public.test_attempts(completed_at);

ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own attempts" ON public.test_attempts
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own attempts" ON public.test_attempts
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own attempts" ON public.test_attempts
    FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- VOCAB PROGRESS (Spaced Repetition)
-- ============================================
CREATE TABLE public.vocab_words (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    word TEXT UNIQUE NOT NULL,
    definition TEXT NOT NULL,
    example_sentence TEXT,
    synonyms TEXT[],
    antonyms TEXT[],
    difficulty TEXT CHECK (difficulty IN ('common', 'advanced', 'rare')),
    frequency_rank INT, -- 1 = most common GRE word
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.vocab_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view vocab" ON public.vocab_words
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE TABLE public.user_vocab_progress (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    word_id UUID REFERENCES public.vocab_words(id) ON DELETE CASCADE NOT NULL,
    -- SM-2 Spaced Repetition fields
    easiness_factor NUMERIC(3,2) DEFAULT 2.50,
    interval_days INT DEFAULT 0,
    repetitions INT DEFAULT 0,
    next_review_date DATE DEFAULT CURRENT_DATE,
    last_reviewed_at TIMESTAMPTZ,
    -- Performance
    correct_streak INT DEFAULT 0,
    total_reviews INT DEFAULT 0,
    correct_reviews INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, word_id)
);

CREATE INDEX idx_user_vocab_user ON public.user_vocab_progress(user_id);
CREATE INDEX idx_user_vocab_next_review ON public.user_vocab_progress(next_review_date);

ALTER TABLE public.user_vocab_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own vocab progress" ON public.user_vocab_progress
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own vocab progress" ON public.user_vocab_progress
    FOR INSERT WITH CHECK (auth.uid() = user_id)
    ON CONFLICT (user_id, word_id) DO UPDATE SET
        easiness_factor = EXCLUDED.easiness_factor,
        interval_days = EXCLUDED.interval_days,
        repetitions = EXCLUDED.repetitions,
        next_review_date = EXCLUDED.next_review_date,
        last_reviewed_at = EXCLUDED.last_reviewed_at,
        correct_streak = EXCLUDED.correct_streak,
        total_reviews = EXCLUDED.total_reviews,
        correct_reviews = EXCLUDED.correct_reviews,
        updated_at = NOW();

-- ============================================
-- STUDY PLAN / ASSIGNED DRILLS
-- ============================================
CREATE TABLE public.study_assignments (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    assigned_by UUID REFERENCES auth.users(id), -- coach/admin
    test_id UUID REFERENCES public.tests(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    due_date DATE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),
    priority INT DEFAULT 1, -- 1=high, 2=medium, 3=low
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_study_assignments_user ON public.study_assignments(user_id);
CREATE INDEX idx_study_assignments_due ON public.study_assignments(due_date);

ALTER TABLE public.study_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own assignments" ON public.study_assignments
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage assignments" ON public.study_assignments
    FOR ALL USING (auth.uid() IN (SELECT id FROM auth.users WHERE email = 'netflixbanadiya@gmail.com'));

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Update timestamp function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_questions_updated_at
    BEFORE UPDATE ON public.questions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tests_updated_at
    BEFORE UPDATE ON public.tests
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_test_attempts_updated_at
    BEFORE UPDATE ON public.test_attempts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_vocab_progress_updated_at
    BEFORE UPDATE ON public.user_vocab_progress
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- SEED DATA: Diagnostic Test
-- ============================================

-- Insert diagnostic test questions (the 20 from our diagnostic)
-- We'll insert questions first, then create the test

-- Verbal Questions (1-10)
INSERT INTO public.questions (section, type, difficulty, topic, subtopic, prompt, options, correct_answer, explanation, source, tags) VALUES
('verbal', 'text_completion', 'medium', 'vocabulary', 'word_meaning',
 'The manager''s decision was so _____ that even his supporters were taken aback.',
 '["banal", "precipitate", "judicious", "languid", "orthodox"]',
 '1', -- precipitate (0-indexed)
 '''Precipitate'' means rash or hasty — a decision so hasty it surprises even supporters. ''Judicious'' means wise, opposite of the context.',
 'custom', ARRAY['diagnostic', 'text_completion']),

('verbal', 'text_completion', 'medium', 'vocabulary', 'word_pair',
 'Despite the _____ nature of the problem, the team approached it with surprising _____.',
 '["intractable / nonchalance", "trivial / rigor", "complex / indifference", "simple / confusion", "urgent / urgency"]',
 '0',
 '''Intractable'' means difficult to solve; ''nonchalance'' means casual indifference. The contrast ''despite... surprising'' fits.',
 'custom', ARRAY['diagnostic', 'text_completion']),

('verbal', 'text_completion', 'medium', 'vocabulary', 'word_meaning',
 'Her argument was _____ because it relied on assumptions that were never verified.',
 '["cogent", "specious", "robust", "succinct", "empirical"]',
 '1',
 '''Specious'' means seemingly plausible but actually false/misleading — perfect for an argument based on unverified assumptions.',
 'custom', ARRAY['diagnostic', 'text_completion']),

('verbal', 'sentence_equivalence', 'easy', 'vocabulary', 'synonym_pair',
 'The professor''s lecture was so _____ that students struggled to stay awake.',
 '["soporific", "riveting", "tedious", "concise", "stimulating"]',
 '[0, 2]',
 'Both ''soporific'' (sleep-inducing) and ''tedious'' (boring, monotonous) fit. ''Riveting'' and ''stimulating'' mean the opposite.',
 'custom', ARRAY['diagnostic', 'sentence_equivalence']),

('verbal', 'sentence_equivalence', 'easy', 'vocabulary', 'synonym_pair',
 'The new policy was _____ by most employees as unfair and arbitrary.',
 '["lauded", "condemned", "praised", "criticized", "ignored"]',
 '[1, 3]',
 'Both ''condemned'' and ''criticized'' mean expressed strong disapproval. ''Lauded'' and ''praised'' mean praised (opposite).',
 'custom', ARRAY['diagnostic', 'sentence_equivalence']),

-- Reading Comprehension (shared passage, 5 questions)
('verbal', 'reading_comprehension', 'medium', 'reading', 'main_idea',
 'Passage: The concept of "creative destruction," coined by economist Joseph Schumpeter, describes the process by which new innovations displace established industries. While this process can cause short-term disruption and job losses, proponents argue it ultimately drives long-term economic growth. Critics, however, point out that the benefits are unevenly distributed, often favoring capital owners over workers.

Question: The author''s attitude toward creative destruction is best described as:',
 '["wholly supportive", "entirely critical", "balanced", "indifferent", "confused"]',
 '2',
 'The passage presents both proponents'' and critics'' views without taking a side — this is a balanced/neutral presentation.',
 'custom', ARRAY['diagnostic', 'reading_comprehension']),

('verbal', 'reading_comprehension', 'easy', 'reading', 'detail',
 'Passage: The concept of "creative destruction," coined by economist Joseph Schumpeter, describes the process by which new innovations displace established industries. While this process can cause short-term disruption and job losses, proponents argue it ultimately drives long-term economic growth. Critics, however, point out that the benefits are unevenly distributed, often favoring capital owners over workers.

Question: According to the passage, critics of creative destruction argue that:',
 '["it causes no economic growth", "it benefits workers more than capital owners", "its benefits are unevenly distributed", "it should be banned", "it only causes short-term disruption"]',
 '2',
 'Directly stated: "Critics... point out that the benefits are unevenly distributed, often favoring capital owners over workers."',
 'custom', ARRAY['diagnostic', 'reading_comprehension']),

('verbal', 'reading_comprehension', 'easy', 'reading', 'vocab_in_context',
 'Passage: The concept of "creative destruction," coined by economist Joseph Schumpeter, describes the process by which new innovations displace established industries. While this process can cause short-term disruption and job losses, proponents argue it ultimately drives long-term economic growth. Critics, however, point out that the benefits are unevenly distributed, often favoring capital owners over workers.

Question: The word "displace" in the passage most nearly means:',
 '["destroy completely", "replace", "move physically", "ignore", "improve"]',
 '1',
 'In context, new innovations "displace" (replace/take the place of) established industries.',
 'custom', ARRAY['diagnostic', 'reading_comprehension']),

('verbal', 'reading_comprehension', 'medium', 'reading', 'inference',
 'Passage: The concept of "creative destruction," coined by economist Joseph Schumpeter, describes the process by which new innovations displace established industries. While this process can cause short-term disruption and job losses, proponents argue it ultimately drives long-term economic growth. Critics, however, point out that the benefits are unevenly distributed, often favoring capital owners over workers.

Question: Which of the following would weaken the proponents'' argument?',
 '["Data showing creative destruction leads to net job growth", "Evidence that displaced workers rarely find new employment", "A study showing innovation increases productivity", "Historical examples of successful industry transitions", "Statistics showing long-term GDP growth"]',
 '1',
 'Proponents argue it drives long-term growth. Evidence that displaced workers rarely find new employment undermines the "long-term benefit" claim.',
 'custom', ARRAY['diagnostic', 'reading_comprehension']),

('verbal', 'reading_comprehension', 'easy', 'reading', 'main_idea',
 'Passage: The concept of "creative destruction," coined by economist Joseph Schumpeter, describes the process by which new innovations displace established industries. While this process can cause short-term disruption and job losses, proponents argue it ultimately drives long-term economic growth. Critics, however, point out that the benefits are unevenly distributed, often favoring capital owners over workers.

Question: The passage suggests that the debate about creative destruction centers on:',
 '["whether it exists at all", "how to stop it", "who benefits and who loses", "when it started", "how fast it happens"]',
 '2',
 'The passage contrasts proponents (long-term growth) vs critics (uneven distribution, capital owners vs workers) — the core debate is about distribution of benefits.',
 'custom', ARRAY['diagnostic', 'reading_comprehension']),

-- Quant Questions (11-20)
('quant', 'multiple_choice', 'easy', 'algebra', 'linear_equations',
 'If 3x + 7 = 22, what is the value of x?',
 '["3", "5", "7", "9", "11"]',
 '1',
 '3x + 7 = 22 → 3x = 15 → x = 5.',
 'custom', ARRAY['diagnostic', 'algebra']),

('quant', 'multiple_choice', 'easy', 'arithmetic', 'percentages',
 'A shirt originally priced at $80 is discounted by 25%. What is the sale price?',
 '["$55", "$60", "$65", "$70", "$75"]',
 '1',
 '25% of $80 = $20. Sale price = $80 - $20 = $60.',
 'custom', ARRAY['diagnostic', 'percentages']),

('quant', 'multiple_choice', 'easy', 'arithmetic', 'percentages',
 'What is 15% of 240?',
 '["24", "30", "36", "40", "48"]',
 '2',
 '15% = 0.15. 0.15 × 240 = 36. Or: 10% = 24, 5% = 12, so 15% = 36.',
 'custom', ARRAY['diagnostic', 'percentages']),

('quant', 'multiple_choice', 'easy', 'arithmetic', 'ratios',
 'The ratio of boys to girls in a class is 3:5. If there are 24 students, how many girls are there?',
 '["8", "12", "15", "16", "18"]',
 '2',
 'Total parts = 3 + 5 = 8. Each part = 24 ÷ 8 = 3. Girls = 5 parts = 5 × 3 = 15.',
 'custom', ARRAY['diagnostic', 'ratios']),

('quant', 'multiple_choice', 'easy', 'arithmetic', 'rate',
 'A car travels 180 miles in 3 hours. What is its average speed?',
 '["45 mph", "50 mph", "55 mph", "60 mph", "65 mph"]',
 '3',
 'Speed = Distance ÷ Time = 180 ÷ 3 = 60 mph.',
 'custom', ARRAY['diagnostic', 'rate']),

('quant', 'multiple_choice', 'easy', 'geometry', 'area',
 'What is the area of a rectangle with length 12 and width 8?',
 '["20", "40", "80", "96", "100"]',
 '3',
 'Area = length × width = 12 × 8 = 96.',
 'custom', ARRAY['diagnostic', 'geometry']),

('quant', 'multiple_choice', 'easy', 'algebra', 'quadratics',
 'If x² = 49, what are the possible values of x?',
 '["7 only", "-7 only", "7 and -7", "49", "24.5"]',
 '2',
 'x² = 49 means x = ±7 (both 7 and -7 squared give 49).',
 'custom', ARRAY['diagnostic', 'quadratics']),

('quant', 'multiple_choice', 'medium', 'arithmetic', 'percent_change',
 'A number is increased by 20% and then decreased by 20%. The final result is:',
 '["the original number", "4% less than original", "4% more than original", "20% less than original", "20% more than original"]',
 '1',
 'Start with 100. +20% = 120. -20% of 120 = 24. Final = 96. That''s 4% less than original.',
 'custom', ARRAY['diagnostic', 'percent_change']),

('quant', 'multiple_choice', 'medium', 'arithmetic', 'averages',
 'The average of 5 numbers is 12. If one number is removed, the average of the remaining 4 is 10. What was the removed number?',
 '["12", "16", "20", "24", "28"]',
 '2',
 'Sum of 5 numbers = 5 × 12 = 60. Sum of remaining 4 = 4 × 10 = 40. Removed = 60 - 40 = 20.',
 'custom', ARRAY['diagnostic', 'averages']),

('quant', 'multiple_choice', 'easy', 'arithmetic', 'probability',
 'A jar contains 3 red, 5 blue, and 2 green marbles. What is the probability of drawing a blue marble?',
 '["1/10", "1/5", "1/2", "3/10", "5/10"]',
 '2',
 'Total marbles = 3 + 5 + 2 = 10. Blue = 5. Probability = 5/10 = 1/2.',
 'custom', ARRAY['diagnostic', 'probability']);

-- Create the diagnostic test
INSERT INTO public.tests (title, description, test_type, section, time_limit_minutes, question_ids, passing_score, is_active)
SELECT
    'GRE Diagnostic Test',
    'Baseline diagnostic covering Verbal (Text Completion, Sentence Equivalence, Reading Comprehension) and Quant (Arithmetic, Algebra, Geometry, Data Analysis). 20 questions, 30 minutes.',
    'diagnostic',
    'mixed',
    30,
    ARRAY(
        SELECT id FROM public.questions
        WHERE tags @> ARRAY['diagnostic']
        ORDER BY
            CASE section WHEN 'verbal' THEN 1 ELSE 2 END,
            created_at
    ),
    12,
    TRUE;