'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/supabase-client'
import { supabase } from '@/lib/supabase-client'
import type { VocabWord, UserVocabProgress } from '@/lib/supabase'
import { formatDate, cn } from '@/lib/utils'
import { Search, RefreshCw, Brain, CheckCircle, XCircle, ArrowLeft, ArrowRight, Volume2 } from 'lucide-react'
import Link from 'next/link'

export default function VocabPage() {
  const { user } = useAuth()
  const [words, setWords] = useState<(VocabWord & { progress?: UserVocabProgress })[]>([])
  const [dueWords, setDueWords] = useState<(VocabWord & { progress: UserVocabProgress })[]>([])
  const [loading, setLoading] = useState(true)
  const [reviewMode, setReviewMode] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'due' | 'learned' | 'new'>('all')

  useEffect(() => {
    if (user) {
      fetchWords()
    }
  }, [user])

  const fetchWords = async () => {
    if (!user) return

    try {
      // Fetch all vocab words
      const { data: wordsData, error: wordsError } = await supabase
        .from('vocab_words')
        .select('*')
        .order('frequency_rank', { ascending: true })

      if (wordsError) throw wordsError

      // Fetch user progress
      const { data: progressData, error: progressError } = await supabase
        .from('user_vocab_progress')
        .select('*')
        .eq('user_id', user.id)

      if (progressError) throw progressError

      const progressMap = new Map(progressData?.map(p => [p.word_id, p]) || [])

      const wordsWithProgress = (wordsData || []).map(w => ({
        ...w,
        progress: progressMap.get(w.id),
      }))

      setWords(wordsWithProgress)

      // Filter due words for review
      const due = wordsWithProgress.filter(w =>
        w.progress && new Date(w.progress.next_review_date) <= new Date()
      )
      setDueWords(due)

    } catch (err) {
      console.error('Error fetching vocab:', err)
    } finally {
      setLoading(false)
    }
  }

  const startReview = () => {
    if (dueWords.length > 0) {
      setReviewMode(true)
      setCurrentIndex(0)
      setShowAnswer(false)
    }
  }

  const handleAnswer = async (quality: 0 | 1 | 2 | 3 | 4 | 5) => {
    if (!user || currentIndex >= dueWords.length) return

    const word = dueWords[currentIndex]
    if (!word.progress) return

    // SM-2 Algorithm
    let { easiness_factor, interval_days, repetitions } = word.progress

    if (quality >= 3) {
      // Correct
      if (repetitions === 0) interval_days = 1
      else if (repetitions === 1) interval_days = 6
      else interval_days = Math.round(interval_days * easiness_factor)
      repetitions++
    } else {
      // Incorrect
      repetitions = 0
      interval_days = 1
    }

    // Update easiness factor
    easiness_factor = Math.max(1.3, easiness_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))

    const nextReview = new Date()
    nextReview.setDate(nextReview.getDate() + interval_days)

    // Update progress
    const { error } = await supabase
      .from('user_vocab_progress')
      .upsert({
        user_id: user.id,
        word_id: word.id,
        easiness_factor,
        interval_days,
        repetitions,
        next_review_date: nextReview.toISOString().split('T')[0],
        last_reviewed_at: new Date().toISOString(),
        correct_streak: quality >= 3 ? (word.progress.correct_streak + 1) : 0,
        total_reviews: word.progress.total_reviews + 1,
        correct_reviews: quality >= 3 ? (word.progress.correct_reviews + 1) : word.progress.correct_reviews,
      }, { onConflict: 'user_id,word_id' })

    if (!error) {
      fetchWords()
    }
  }

  const nextCard = () => {
    if (currentIndex < dueWords.length - 1) {
      setCurrentIndex(currentIndex + 1)
      setShowAnswer(false)
    } else {
      setReviewMode(false)
      setCurrentIndex(0)
      fetchWords() // refresh counts
    }
  }

  const prevCard = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1)
      setShowAnswer(false)
    }
  }

  const filteredWords = words.filter(w => {
    if (filter === 'due') return w.progress && new Date(w.progress.next_review_date) <= new Date()
    if (filter === 'learned') return w.progress && w.progress.repetitions > 0
    if (filter === 'new') return !w.progress
    return true
  }).filter(w =>
    w.word.toLowerCase().includes(search.toLowerCase()) ||
    w.definition.toLowerCase().includes(search.toLowerCase())
  )

  if (reviewMode && dueWords.length > 0) {
    const word = dueWords[currentIndex]
    return (
      <div className="min-h-screen bg-surface-50">
        <header className="bg-white border-b border-surface-200 sticky top-0 z-50">
          <div className="max-w-3xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <button onClick={() => { setReviewMode(false); setShowAnswer(false); }} className="btn-ghost p-2">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="text-center">
                <h1 className="font-semibold text-surface-900">Vocab Review</h1>
                <p className="text-sm text-surface-500">{currentIndex + 1} of {dueWords.length}</p>
              </div>
              <div className="w-10" />
            </div>
            <div className="mt-4 h-2 bg-surface-100 rounded-full overflow-hidden">
              <div className="h-full bg-primary-600 transition-all duration-300" style={{ width: `${((currentIndex + 1) / dueWords.length) * 100}%` }} />
            </div>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 py-8">
          <div className="card p-8 text-center">
            <div className={cn('text-5xl font-bold mb-6', word.progress?.repetitions ? 'text-green-600' : 'text-surface-900')}>
              {word.word}
            </div>

            {!showAnswer ? (
              <button onClick={() => setShowAnswer(true)} className="btn-primary w-full py-4 text-lg">
                Show Answer
              </button>
            ) : (
              <div className="space-y-4 text-left">
                <div className="p-4 bg-surface-50 rounded-lg">
                  <p className="text-surface-700">{word.definition}</p>
                  {word.example_sentence && (
                    <p className="text-surface-500 text-sm mt-2 italic">"{word.example_sentence}"</p>
                  )}
                  {word.synonyms?.length && (
                    <p className="text-primary-600 text-sm mt-2"><strong>Synonyms:</strong> {word.synonyms.join(', ')}</p>
                  )}
                  {word.antonyms?.length && (
                    <p className="text-red-600 text-sm"><strong>Antonyms:</strong> {word.antonyms.join(', ')}</p>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => { handleAnswer(0); nextCard(); }}
                    className="btn-danger flex-1"
                  >
                    <XCircle className="w-4 h-4 mr-1" /> Again
                  </button>
                  <button
                    onClick={() => { handleAnswer(3); nextCard(); }}
                    className="btn-secondary flex-1"
                  >
                    <CheckCircle className="w-4 h-4 mr-1" /> Hard
                  </button>
                  <button
                    onClick={() => { handleAnswer(4); nextCard(); }}
                    className="btn-secondary flex-1"
                  >
                    <CheckCircle className="w-4 h-4 mr-1" /> Good
                  </button>
                  <button
                    onClick={() => { handleAnswer(5); nextCard(); }}
                    className="btn-primary flex-1"
                  >
                    <CheckCircle className="w-4 h-4 mr-1" /> Easy
                  </button>
                </div>

                <div className="flex gap-3 pt-4">
                  <button onClick={prevCard} disabled={currentIndex === 0} className="btn-ghost flex-1">
                    <ArrowLeft className="w-4 h-4 mr-1" /> Previous
                  </button>
                  <button onClick={nextCard} disabled={currentIndex === dueWords.length - 1} className="btn-primary flex-1">
                    Next <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-50">
      <header className="bg-white border-b border-surface-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/dashboard" className="btn-ghost p-2">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-bold text-surface-900">Vocabulary</h1>
            <div className="w-10" />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Words" value={words.length} icon={<Brain className="w-5 h-5" />} color="primary" />
          <StatCard label="Due for Review" value={dueWords.length} icon={<RefreshCw className="w-5 h-5" />} color="orange" />
          <StatCard label="Learned" value={words.filter(w => w.progress && w.progress.repetitions > 0).length} icon={<CheckCircle className="w-5 h-5" />} color="green" />
          <StatCard label="New" value={words.filter(w => !w.progress).length} icon={<XCircle className="w-5 h-5" />} color="blue" />
        </div>

        {/* Review Button */}
        {dueWords.length > 0 && !reviewMode && (
          <div className="mb-8">
            <button onClick={startReview} className="btn-primary w-full md:w-auto px-8 py-4 text-lg flex items-center justify-center gap-2 mx-auto md:mx-0">
              <RefreshCw className="w-5 h-5" />
              Start Review ({dueWords.length} due)
            </button>
          </div>
        )}

        {/* Search & Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search words, definitions..."
              className="input pl-10"
            />
          </div>
          <select
            value={filter}
            onChange={e => setFilter(e.target.value as any)}
            className="input w-full md:w-48"
          >
            <option value="all">All Words</option>
            <option value="due">Due for Review</option>
            <option value="learned">Learned</option>
            <option value="new">New</option>
          </select>
        </div>

        {/* Word List */}
        {loading ? (
          <div className="flex items-center justify-center py-12 text-primary-600">Loading vocabulary...</div>
        ) : (
          <div className="space-y-2">
            {filteredWords.length === 0 ? (
              <div className="card p-12 text-center text-surface-500">
                No words found matching your criteria.
              </div>
            ) : (
              filteredWords.map((word, idx) => (
                <WordRow key={idx} word={word} index={idx + 1} />
              ))
            )}
          </div>
        )}
      </main>
    </div>
  )
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  const colors = {
    primary: 'bg-primary-100 text-primary-600',
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    orange: 'bg-orange-100 text-orange-600',
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-surface-500 mb-1">{label}</p>
          <p className="text-2xl font-bold text-surface-900">{value}</p>
        </div>
        <div className={`${colors[color as keyof typeof colors] || colors.primary} p-3 rounded-lg`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

function WordRow({ word, index }: { word: VocabWord & { progress?: UserVocabProgress }; index: number }) {
  const isDue = word.progress && new Date(word.progress.next_review_date) <= new Date()
  const isLearned = word.progress && word.progress.repetitions > 0

  return (
    <div className={cn('card p-4 flex items-center gap-4', isDue && 'border-l-4 border-yellow-400')}>
      <span className="text-sm text-surface-400 w-8 text-right">{index}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold text-surface-900">{word.word}</span>
          {isDue && <span className="badge-warning text-xs">Due</span>}
          {isLearned && <span className="badge-success text-xs">Learned</span>}
          {!word.progress && <span className="badge-gray text-xs">New</span>}
          {word.difficulty && (
            <span className={cn('badge text-xs', word.difficulty === 'common' ? 'bg-green-100 text-green-700' :
              word.difficulty === 'advanced' ? 'bg-yellow-100 text-yellow-700' :
              'bg-red-100 text-red-700')}>
              {word.difficulty}
            </span>
          )}
        </div>
        <p className="text-surface-600 text-sm mt-1 line-clamp-1">{word.definition}</p>
        {word.progress && (
          <div className="flex items-center gap-4 mt-2 text-xs text-surface-500">
            <span>Reviews: {word.progress.total_reviews}</span>
            <span>Streak: {word.progress.correct_streak}</span>
            <span>Next: {formatDate(word.progress.next_review_date)}</span>
          </div>
        )}
      </div>
      <div className="text-right">
        {word.frequency_rank && <span className="text-xs text-surface-400">#{word.frequency_rank}</span>}
      </div>
    </div>
  )
}