'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase-client'
import { useAuth } from '@/lib/supabase-client'
import type { TestAttempt, Question } from '@/lib/supabase'
import { formatDate, formatTime, getScoreColor, cn } from '@/lib/utils'
import { ArrowLeft, TrendingUp, Target, Brain, Clock, Trophy, CheckCircle, XCircle, Download, Share2 } from 'lucide-react'
import Link from 'next/link'

export default function ResultsPage() {
  const router = useRouter()
  const params = useParams()
  const { user } = useAuth()
  const attemptId = params.id as string

  const [attempt, setAttempt] = useState<TestAttempt | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) {
      router.push('/auth')
      return
    }
    fetchResults()
  }, [user, attemptId, router])

  const fetchResults = async () => {
    if (!attemptId) return

    try {
      const { data: attemptData, error: attemptError } = await supabase
        .from('test_attempts')
        .select('*')
        .eq('id', attemptId)
        .eq('user_id', user?.id)
        .single()

      if (attemptError || !attemptData) {
        setError('Attempt not found')
        return
      }

      setAttempt(attemptData)

      if (attemptData.answers && attemptData.answers.length > 0) {
        const questionIds = attemptData.answers.map((a: any) => a.question_id)
        const { data: questionsData, error: questionsError } = await supabase
          .from('questions')
          .select('*')
          .in('id', questionIds)

        if (!questionsError && questionsData) {
          setQuestions(questionsData)
        }
      }
    } catch (err) {
      setError('Failed to load results')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-primary-600 text-2xl">Loading results...</div>
      </div>
    )
  }

  if (error || !attempt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50 px-4">
        <div className="card p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-surface-900 mb-2">Unable to Load Results</h2>
          <p className="text-surface-600 mb-6">{error}</p>
          <Link href="/dashboard" className="btn-primary">Back to Dashboard</Link>
        </div>
      </div>
    )
  }

  // All computed values BEFORE return - no nested ternaries in JSX
  const verbalPct = attempt.verbal_total > 0 ? (attempt.verbal_correct / attempt.verbal_total) * 100 : 0
  const quantPct = attempt.quant_total > 0 ? (attempt.quant_correct / attempt.quant_total) * 100 : 0
  const totalPct = attempt.verbal_total + attempt.quant_total > 0
    ? ((attempt.verbal_correct + attempt.quant_correct) / (attempt.verbal_total + attempt.quant_total)) * 100
    : 0

  let scoreLevel: string
  if (totalPct >= 80) scoreLevel = 'Excellent'
  else if (totalPct >= 60) scoreLevel = 'Good'
  else if (totalPct >= 40) scoreLevel = 'Fair'
  else scoreLevel = 'Needs Work'

  let scoreColor: string
  if (totalPct >= 80) scoreColor = 'text-green-600'
  else if (totalPct >= 60) scoreColor = 'text-blue-600'
  else if (totalPct >= 40) scoreColor = 'text-yellow-600'
  else scoreColor = 'text-red-600'

  const verbalPctVal = attempt.verbal_total > 0 ? (attempt.verbal_correct / attempt.verbal_total) * 100 : 0
  const quantPctVal = attempt.quant_total > 0 ? (attempt.quant_correct / attempt.quant_total) * 100 : 0

  const hasWeakTopics = attempt.weak_topics && attempt.weak_topics.length > 0
  const hasStrongTopics = attempt.strong_topics && attempt.strong_topics.length > 0
  const showTopicsSection = hasWeakTopics || hasStrongTopics

  const scoreColorBg = scoreColor.replace('text-', 'bg-').replace('600', '100').replace('700', '600')

  return (
    <div className="min-h-screen bg-surface-50">
      <header className="bg-white border-b border-surface-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/dashboard" className="btn-ghost p-2">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex-1 text-center">
              <h1 className="font-semibold text-surface-900">Test Results</h1>
            </div>
            <div className="w-10" />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <section className="mb-8">
          <div className="grid md:grid-cols-4 gap-4 mb-6">
            <ScoreCard
              label="Total Score"
              value={attempt.total_score || 0}
              max={340}
              icon={<Trophy className="w-6 h-6" />}
              color={scoreColorBg}
              trend={scoreLevel}
            />
            <ScoreCard
              label="Verbal"
              value={`${attempt.verbal_correct}/${attempt.verbal_total}`}
              subLabel={`${Math.round(verbalPctVal)}%`}
              icon={<Brain className="w-5 h-5" />}
              color="bg-blue-100 text-blue-600"
            />
            <ScoreCard
              label="Quantitative"
              value={`${attempt.quant_correct}/${attempt.quant_total}`}
              subLabel={`${Math.round(quantPctVal)}%`}
              icon={<TrendingUp className="w-5 h-5" />}
              color="bg-green-100 text-green-600"
            />
            <ScoreCard
              label="Time"
              value={formatTime(attempt.time_spent_seconds || 0)}
              icon={<Clock className="w-5 h-5" />}
              color="bg-orange-100 text-orange-600"
            />
          </div>

          <div className="text-center mb-8">
            <span className={cn(
              'inline-flex items-center gap-2 px-6 py-3 rounded-full text-lg font-semibold',
              scoreColor
            )}>
              <Trophy className="w-5 h-5" />
              {scoreLevel} Performance
            </span>
          </div>
        </section>

        <div className="flex flex-wrap gap-4 mb-8">
          <button className="btn-secondary flex items-center gap-2" onClick={() => window.print()}>
            <Download className="w-4 h-4" />
            Print / Save PDF
          </button>
          <button className="btn-ghost flex items-center gap-2">
            <Share2 className="w-4 h-4" />
            Share Results
          </button>
          <Link href="/dashboard" className="btn-primary flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>

        <section className="mb-8">
          <h2 className="text-xl font-semibold text-surface-900 mb-4">Question-by-Question Review</h2>

          {attempt.answers && attempt.answers.length > 0 && (
            <div className="space-y-4">
              {attempt.answers.map((answer, idx) => {
                const question = questions.find(q => q.id === answer.question_id)
                const isCorrect = answer.correct
                const userAnswer = answer.user_answer
                const correctAnswer = question?.correct_answer

                return (
                  <div key={idx} className={cn('card p-4', isCorrect ? 'border-l-4 border-green-500' : 'border-l-4 border-red-500')}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={cn(
                            'badge text-xs',
                            question?.section === 'verbal' ? 'bg-blue-100 text-blue-700' :
                            question?.section === 'quant' ? 'bg-green-100 text-green-700' :
                            'bg-purple-100 text-purple-700'
                          )}>
                            {question?.section?.charAt(0).toUpperCase() + question?.section?.slice(1)}
                          </span>
                          <span className={cn('badge text-xs', getDifficultyColor(question?.difficulty || 'medium'))}>
                            {question?.difficulty}
                          </span>
                          <span className={cn(
                            'flex items-center gap-1 text-sm font-medium',
                            isCorrect ? 'text-green-600' : 'text-red-600'
                          )}>
                            {isCorrect ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                            {isCorrect ? 'Correct' : 'Incorrect'}
                          </span>
                          {answer.flagged && <span className="badge-warning text-xs">Flagged</span>}
                        </div>

                        <p className="text-surface-900 mb-3">{question?.prompt || question?.question}</p>

                        <div className="grid sm:grid-cols-2 gap-4 text-sm">
                          <div className="p-3 bg-surface-50 rounded-lg">
                            <p className="text-surface-500 mb-1">Your Answer</p>
                            <p className={cn('font-medium', isCorrect ? 'text-green-700' : 'text-red-700')}>
                              {formatAnswer(userAnswer, question)}
                            </p>
                          </div>
                          {!isCorrect && (
                            <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                              <p className="text-green-700 mb-1">Correct Answer</p>
                              <p className="font-medium text-green-800">
                                {formatAnswer(correctAnswer, question)}
                              </p>
                            </div>
                          )}
                        </div>

                        {question?.explanation && (
                          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                            <p className="text-blue-800 font-medium mb-1">Explanation</p>
                            <p className="text-blue-700 text-sm">{question.explanation}</p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        {answer.time_seconds && (
                          <span className="text-xs text-surface-500">
                            {Math.floor(answer.time_seconds / 60)}:{String(answer.time_seconds % 60).padStart(2, '0')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {showTopicsSection && (
          <section className="mb-8">
            <div className="grid md:grid-cols-2 gap-6">
              {hasWeakTopics && (
                <div className="card p-6 border-l-4 border-red-500">
                  <h3 className="flex items-center gap-2 text-red-700 font-semibold mb-4">
                    <Target className="w-5 h-5" />
                    Focus Areas
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {attempt.weak_topics!.map((topic, i) => (
                      <span key={i} className="badge-danger">{topic}</span>
                    ))}
                  </div>
                </div>
              )}
              {hasStrongTopics && (
                <div className="card p-6 border-l-4 border-green-500">
                  <h3 className="flex items-center gap-2 text-green-700 font-semibold mb-4">
                    <CheckCircle className="w-5 h-5" />
                    Strong Areas
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {attempt.strong_topics!.map((topic, i) => (
                      <span key={i} className="badge-success">{topic}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function ScoreCard({ label, value, max, subLabel, icon, color, trend }: {
  label: string
  value: string | number
  max?: number
  subLabel?: string
  icon: React.ReactNode
  color: string
  trend?: string
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-surface-500 mb-1">{label}</p>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-bold text-surface-900">{value}</p>
            {max && <span className="text-surface-400">/ {max}</span>}
          </div>
          {subLabel && <p className="text-sm text-surface-500 mt-1">{subLabel}</p>}
          {trend && <span className="inline-block mt-2 text-xs font-medium px-2 py-0.5 rounded bg-surface-100 text-surface-600">{trend}</span>}
        </div>
        <div className={`${color} p-3 rounded-lg`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

function formatAnswer(answer: any, question: Question | undefined): string {
  if (answer === undefined || answer === null || answer === '') return 'Not answered'

  if (Array.isArray(answer)) {
    return answer.map(a => {
      if (question?.options && typeof a === 'number') {
        return `${String.fromCharCode(65 + a)}) ${question.options[a]}`
      }
      return String(a)
    }).join(', ')
  }

  if (typeof answer === 'number' && question?.options) {
    return `${String.fromCharCode(65 + answer)}) ${question.options[answer]}`
  }

  return String(answer)
}