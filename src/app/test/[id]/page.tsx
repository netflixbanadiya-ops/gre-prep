'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase-client'
import { useAuth } from '@/lib/supabase-client'
import type { Question, Test, AttemptAnswer } from '@/lib/supabase'
import { formatTime, cn } from '@/lib/utils'
import { ArrowLeft, ArrowRight, CheckCircle, AlertCircle, Flag, Clock, ChevronLeft, ChevronRight, Save, X } from 'lucide-react'

interface QuestionWithIndex extends Question {
  index: number
}

export default function TestPage() {
  const router = useRouter()
  const params = useParams()
  const { user } = useAuth()
  const testId = params.id as string

  const [test, setTest] = useState<Test | null>(null)
  const [questions, setQuestions] = useState<QuestionWithIndex[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string | number | (string | number)[]>>({})
  const [flagged, setFlagged] = useState<Set<number>>(new Set())
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [startTime, setStartTime] = useState<number>(Date.now())
  const [status, setStatus] = useState<'loading' | 'instructions' | 'active' | 'paused' | 'review' | 'completed'>('loading')
  const [showReview, setShowReview] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const questionStartRef = useRef<number>(Date.now())

  // Fetch test and questions
  useEffect(() => {
    const fetchTest = async () => {
      if (!testId) return

      const { data: testData, error: testError } = await supabase
        .from('tests')
        .select('*')
        .eq('id', testId)
        .single()

      if (testError || !testData) {
        router.push('/dashboard')
        return
      }

      setTest(testData)

      // Fetch questions
      const { data: questionsData, error: questionsError } = await supabase
        .from('questions')
        .select('*')
        .in('id', testData.question_ids)

      if (!questionsError && questionsData) {
        // Order questions as per test.question_ids
        const orderedQuestions = testData.question_ids
          .map((id, index) => {
            const q = questionsData.find(q => q.id === id)
            return q ? { ...q, index } : null
          })
          .filter(Boolean) as QuestionWithIndex[]

        setQuestions(orderedQuestions)
      }

      // Set timer
      if (testData.time_limit_minutes) {
        setTimeLeft(testData.time_limit_minutes * 60)
      }

      setStatus('instructions')
    }

    fetchTest()
  }, [testId, router])

  // Timer
  useEffect(() => {
    if (status !== 'active' || timeLeft === null) return

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          handleTimeUp()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [status, timeLeft])

  const handleTimeUp = () => {
    setStatus('review')
    // Auto-submit after review
    setTimeout(() => handleSubmit(), 10000)
  }

  const handleAnswerChange = (questionId: string, answer: string | number | (string | number)[]) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }))
    questionStartRef.current = Date.now()
  }

  const toggleFlag = (index: number) => {
    setFlagged(prev => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const goToQuestion = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentIndex(index)
    }
  }

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1)
    } else {
      setShowReview(true)
    }
  }

  const prevQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1)
    }
  }

  const startTest = () => {
    setStatus('active')
    questionStartRef.current = Date.now()
  }

  const pauseTest = () => {
    setStatus('paused')
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const resumeTest = () => {
    setStatus('active')
  }

  const handleSubmit = async () => {
    if (submitting || !user || !test) return

    setSubmitting(true)
    setStatus('completed')
    if (timerRef.current) clearInterval(timerRef.current)

    const timeSpent = Math.floor((Date.now() - startTime) / 1000)

    // Calculate scores
    let verbalCorrect = 0, verbalTotal = 0, quantCorrect = 0, quantTotal = 0
    const attemptAnswers: AttemptAnswer[] = []

    questions.forEach(q => {
      const userAnswer = answers[q.id]
      let isCorrect = false

      if (Array.isArray(q.correct_answer)) {
        isCorrect = Array.isArray(userAnswer) &&
          userAnswer.length === q.correct_answer.length &&
          q.correct_answer.every(v => (userAnswer as (string | number)[]).includes(v))
      } else {
        isCorrect = userAnswer === q.correct_answer
      }

      const timeSeconds = Math.floor((Date.now() - questionStartRef.current) / 1000) // approximate

      attemptAnswers.push({
        question_id: q.id,
        user_answer: userAnswer ?? '',
        correct: isCorrect,
        time_seconds: timeSeconds,
      })

      if (q.section === 'verbal') {
        verbalTotal++
        if (isCorrect) verbalCorrect++
      } else if (q.section === 'quant') {
        quantTotal++
        if (isCorrect) quantCorrect++
      }
    })

    const totalScore = verbalCorrect + quantCorrect
    const scaledTotal = 260 + Math.round((totalScore / questions.length) * 80) // rough 260-340 scaling

    // Save attempt
    const { error } = await supabase.from('test_attempts').insert({
      user_id: user.id,
      test_id: test.id,
      started_at: new Date(startTime).toISOString(),
      completed_at: new Date().toISOString(),
      time_spent_seconds: timeSpent,
      status: 'completed',
      verbal_correct: verbalCorrect,
      verbal_total: verbalTotal,
      quant_correct: quantCorrect,
      quant_total: quantTotal,
      total_score: scaledTotal,
      answers: attemptAnswers,
      weak_topics: [], // TODO: calculate
      strong_topics: [], // TODO: calculate
    })

    if (!error) {
      router.push(`/results/${test.id}`)
    } else {
      console.error('Submit error:', error)
      setSubmitting(false)
      setStatus('review')
    }
  }

  const currentQuestion = questions[currentIndex]

  if (status === 'loading') {
    return <div className="min-h-screen flex items-center justify-center text-primary-600 text-xl">Loading test...</div>
  }

  if (status === 'instructions') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50 px-4 py-12">
        <div className="w-full max-w-2xl card p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-surface-900 mb-2">{test?.title}</h1>
            <p className="text-surface-600">{test?.description}</p>
          </div>

          <div className="space-y-4 mb-8 text-sm text-surface-600">
            <div className="flex items-center gap-3 p-4 bg-surface-50 rounded-lg">
              <span className="w-8 h-8 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-bold">1</span>
              <span>{questions.length} questions total</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-surface-50 rounded-lg">
              <span className="w-8 h-8 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-bold">2</span>
              <span>{test?.time_limit_minutes ? `${test.time_limit_minutes} minutes` : 'Untimed'}</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-surface-50 rounded-lg">
              <span className="w-8 h-8 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-bold">3</span>
              <span>Sections: Verbal + Quantitative</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-surface-50 rounded-lg">
              <span className="w-8 h-8 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-bold">4</span>
              <span>Flag questions for review. Navigate freely.</span>
            </div>
          </div>

          <button onClick={startTest} className="btn-primary w-full py-4 text-lg">
            Start Test
          </button>
        </div>
      </div>
    )
  }

  if (!currentQuestion) return null

  const progress = ((currentIndex + 1) / questions.length) * 100
  const answeredCount = Object.keys(answers).length

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Top Bar */}
      <header className="bg-white border-b border-surface-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-4">
              <button onClick={prevQuestion} disabled={currentIndex === 0} className="btn-ghost p-2">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex-1 max-w-md">
                <div className="h-2 bg-surface-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
              <button onClick={nextQuestion} disabled={currentIndex === questions.length - 1} className="btn-ghost p-2">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-sm text-surface-600">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="text-sm text-surface-600">
                {answeredCount}/{questions.length} answered
              </span>
              {timeLeft !== null && (
                <div className={cn(
                  'flex items-center gap-2 font-mono text-lg font-medium',
                  timeLeft < 300 ? 'text-red-600 animate-pulse' :
                  timeLeft < 600 ? 'text-yellow-600' :
                  'text-surface-700'
                )}>
                  <Clock className="w-5 h-5" />
                  {formatTime(timeLeft)}
                </div>
              )}
              {status === 'active' && (
                <button onClick={pauseTest} className="btn-secondary text-sm">Pause</button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Question Navigation Bar */}
      <div className="bg-white border-b border-surface-200 sticky top-14 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 overflow-x-auto">
          <div className="flex gap-1 min-w-max" role="tablist">
            {questions.map((_, i) => (
              <button
                key={i}
                onClick={() => goToQuestion(i)}
                className={cn(
                  'w-10 h-10 rounded-lg text-sm font-medium transition-all',
                  'flex items-center justify-center',
                  i === currentIndex
                    ? 'bg-primary-600 text-white'
                    : flagged.has(i)
                    ? 'bg-yellow-100 text-yellow-700 border-2 border-yellow-300'
                    : answers[questions[i].id] !== undefined
                    ? 'bg-green-100 text-green-700'
                    : 'bg-surface-100 text-surface-600 hover:bg-surface-200'
                )}
                aria-label={`Question ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={cn(
              'badge',
              currentQuestion.section === 'verbal' ? 'bg-blue-100 text-blue-700' :
              currentQuestion.section === 'quant' ? 'bg-green-100 text-green-700' :
              'bg-purple-100 text-purple-700'
            )}>
              {currentQuestion.section.charAt(0).toUpperCase() + currentQuestion.section.slice(1)}
            </span>
            <span className={cn('badge', getDifficultyColor(currentQuestion.difficulty))}>
              {currentQuestion.difficulty}
            </span>
          </div>
          <button
            onClick={() => toggleFlag(currentIndex)}
            className={cn(
              'btn-ghost p-2',
              flagged.has(currentIndex) && 'bg-yellow-100 text-yellow-600'
            )}
            aria-label={flagged.has(currentIndex) ? 'Unflag' : 'Flag for review'}
          >
            <Flag className={cn('w-5 h-5', flagged.has(currentIndex) && 'fill-current')} />
          </button>
        </div>

        <div className="card p-6 animate-in">
          {/* Question */}
          <div className="mb-6">
            {currentQuestion.type === 'reading_comprehension' && currentQuestion.prompt && (
              <div className="mb-6 p-4 bg-surface-50 rounded-lg border-l-4 border-primary-500">
                <p className="text-sm text-surface-600 italic">{currentQuestion.prompt}</p>
              </div>
            )}

            {currentQuestion.question ? (
              <p className="text-lg font-medium text-surface-900 mb-6">{currentQuestion.question}</p>
            ) : (
              <p className="text-lg font-medium text-surface-900 mb-6">{currentQuestion.prompt}</p>
            )}
          </div>

          {/* Options */}
          {currentQuestion.options && currentQuestion.options.length > 0 && (
            <div className="space-y-3">
              {currentQuestion.options.map((option, optIndex) => {
                const isSelected = Array.isArray(answers[currentQuestion.id])
                  ? (answers[currentQuestion.id] as (string | number)[]).includes(optIndex)
                  : answers[currentQuestion.id] === optIndex

                const isMulti = currentQuestion.type === 'sentence_equivalence'

                return (
                  <label
                    key={optIndex}
                    className={cn(
                      'relative p-4 rounded-lg border-2 cursor-pointer transition-all',
                      isSelected
                        ? 'bg-primary-50 border-primary-500'
                        : 'border-surface-200 hover:border-primary-300'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'w-5 h-5 flex items-center justify-center border-2 rounded transition-colors',
                        isMulti ? 'rounded' : 'rounded-full',
                        isSelected
                          ? 'bg-primary-600 border-primary-600 text-white'
                          : 'border-surface-300 text-surface-500'
                      )}>
                        {isSelected && (
                          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <span className="flex-1 text-surface-900">{option}</span>
                    </div>
                    <input
                      type={isMulti ? 'checkbox' : 'radio'}
                      name={`q-${currentQuestion.id}`}
                      value={optIndex}
                      checked={isSelected}
                      onChange={() => {
                        if (isMulti) {
                          const current = (answers[currentQuestion.id] as number[]) || []
                          const next = current.includes(optIndex)
                            ? current.filter(x => x !== optIndex)
                            : [...current, optIndex]
                          handleAnswerChange(currentQuestion.id, next)
                        } else {
                          handleAnswerChange(currentQuestion.id, optIndex)
                        }
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </label>
                )
              })}
            </div>
          )}

          {/* Numeric Entry / Text Input for other types */}
          {(!currentQuestion.options || currentQuestion.options.length === 0) && (
            <div className="mt-4">
              <input
                type="text"
                value={(answers[currentQuestion.id] as string) || ''}
                onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                placeholder="Enter your answer..."
                className="input max-w-md"
              />
            </div>
          )}

          {/* Explanation placeholder (shown after submit) */}
          {showReview && currentQuestion.explanation && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-medium text-green-800 mb-2">Explanation</h4>
              <p className="text-green-700">{currentQuestion.explanation}</p>
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={prevQuestion}
            disabled={currentIndex === 0}
            className="btn-secondary flex items-center gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <div className="flex items-center gap-2">
            {currentIndex === questions.length - 1 ? (
              <button
                onClick={() => { setShowReview(true); nextQuestion(); }}
                className="btn-primary flex items-center gap-2"
              >
                Review & Submit
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={nextQuestion} className="btn-primary flex items-center gap-2">
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Review Modal */}
        {showReview && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
              <div className="p-6 border-b border-surface-200 flex items-center justify-between">
                <h2 className="text-xl font-bold text-surface-900">Review & Submit</h2>
                <button onClick={() => setShowReview(false)} className="btn-ghost p-2">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-surface-600 mb-4">
                  {answeredCount} of {questions.length} questions answered.
                  {flagged.size > 0 && <span className="ml-2 text-yellow-600 font-medium">({flagged.size} flagged)</span>}
                </p>

                <div className="grid gap-2 mb-6" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))' }}>
                  {questions.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => { setShowReview(false); goToQuestion(i); }}
                      className={cn(
                        'w-10 h-10 rounded-lg text-sm font-medium transition-all',
                        i === currentIndex
                          ? 'bg-primary-600 text-white'
                          : flagged.has(i)
                          ? 'bg-yellow-100 text-yellow-700 border-2 border-yellow-300'
                          : answers[questions[i].id] !== undefined
                          ? 'bg-green-100 text-green-700'
                          : 'bg-surface-100 text-surface-600'
                      )}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setShowReview(false)} className="btn-secondary flex-1">
                    Continue Reviewing
                  </button>
                  <button onClick={handleSubmit} disabled={submitting} className="btn-primary flex-1">
                    {submitting ? 'Submitting...' : 'Submit Test'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Paused Overlay */}
        {status === 'paused' && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4 text-center">
              <h2 className="text-2xl font-bold text-surface-900 mb-2">Test Paused</h2>
              <p className="text-surface-600 mb-6">Timer is stopped. Resume when ready.</p>
              <div className="flex gap-3">
                <button onClick={resumeTest} className="btn-primary flex-1">Resume</button>
                <button onClick={() => router.push('/dashboard')} className="btn-secondary flex-1">Quit Test</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}