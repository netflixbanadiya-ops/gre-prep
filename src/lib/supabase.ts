import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Types
export type Profile = {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  target_gre_date: string | null
  target_verbal: number
  target_quant: number
  target_total: number
  created_at: string
  updated_at: string
}

export type Question = {
  id: string
  section: 'verbal' | 'quant' | 'writing'
  type: 'text_completion' | 'sentence_equivalence' | 'reading_comprehension' | 'quantitative_comparison' | 'multiple_choice' | 'numeric_entry' | 'issue_essay' | 'argument_essay'
  difficulty: 'easy' | 'medium' | 'hard'
  topic: string | null
  subtopic: string | null
  prompt: string
  options: string[] | null
  correct_answer: string | number | (string | number)[]
  explanation: string | null
  source: string | null
  tags: string[]
  created_at: string
}

export type Test = {
  id: string
  title: string
  description: string | null
  test_type: 'diagnostic' | 'full_mock' | 'section_drill' | 'topic_drill' | 'vocab_set'
  section: 'verbal' | 'quant' | 'writing' | 'mixed' | null
  time_limit_minutes: number | null
  question_ids: string[]
  passing_score: number | null
  is_active: boolean
  created_at: string
}

export type TestAttempt = {
  id: string
  user_id: string
  test_id: string
  started_at: string
  completed_at: string | null
  time_spent_seconds: number | null
  status: 'in_progress' | 'completed' | 'abandoned'
  verbal_correct: number
  verbal_total: number
  quant_correct: number
  quant_total: number
  writing_score: number | null
  total_score: number | null
  answers: AttemptAnswer[]
  weak_topics: string[]
  strong_topics: string[]
  created_at: string
}

export type AttemptAnswer = {
  question_id: string
  user_answer: string | number | (string | number)[]
  correct: boolean
  time_seconds: number
}

export type VocabWord = {
  id: string
  word: string
  definition: string
  example_sentence: string | null
  synonyms: string[]
  antonyms: string[]
  difficulty: 'common' | 'advanced' | 'rare'
  frequency_rank: number | null
}

export type UserVocabProgress = {
  id: string
  user_id: string
  word_id: string
  easiness_factor: number
  interval_days: number
  repetitions: number
  next_review_date: string
  last_reviewed_at: string | null
  correct_streak: number
  total_reviews: number
  correct_reviews: number
}

export type StudyAssignment = {
  id: string
  user_id: string
  assigned_by: string | null
  test_id: string | null
  title: string
  description: string | null
  due_date: string
  status: 'pending' | 'in_progress' | 'completed' | 'skipped'
  priority: number
  created_at: string
  completed_at: string | null
}