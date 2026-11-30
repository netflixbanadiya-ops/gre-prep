'use client'

import { useAuth } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase-client'
import type { TestAttempt, Test } from '@/lib/supabase'
import { formatDate, getScoreColor, cn } from '@/lib/utils'
import { ArrowRight, TrendingUp, Target, Brain, Clock, Trophy, RefreshCw, ChevronRight } from 'lucide-react'

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalAttempts: 0,
    bestVerbal: 0,
    bestQuant: 0,
    bestTotal: 0,
    avgVerbal: 0,
    avgQuant: 0,
    studyStreak: 0,
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/auth')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user) {
      fetchData()
    }
  }, [user, authLoading])

  const fetchData = async () => {
    if (!user) return

    try {
      // Fetch test attempts
      const { data: attemptsData, error: attemptsError } = await supabase
        .from('test_attempts')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })

      if (!attemptsError && attemptsData) {
        setAttempts(attemptsData)
        calculateStats(attemptsData)
      }

      // Fetch available tests
      const { data: testsData, error: testsError } = await supabase
        .from('tests')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })

      if (!testsError && testsData) {
        setTests(testsData)
      }
    } catch (err) {
      console.error('Error fetching data:', err)
    } finally {
      setLoading(false)
    }
  }

  const calculateStats = (data: TestAttempt[]) => {
    const completed = data.filter(a => a.status === 'completed')
    const total = completed.length
    if (total === 0) return

    const verbalScores = completed.map(a => a.verbal_correct)
    const quantScores = completed.map(a => a.quant_correct)
    const totalScores = completed.map(a => a.total_score || 0)

    setStats({
      totalAttempts: total,
      bestVerbal: Math.max(...verbalScores),
      bestQuant: Math.max(...quantScores),
      bestTotal: Math.max(...totalScores),
      avgVerbal: Math.round(verbalScores.reduce((a, b) => a + b, 0) / total * 10) / 10,
      avgQuant: Math.round(quantScores.reduce((a, b) => a + b, 0) / total * 10) / 10,
      studyStreak: calculateStreak(completed),
    })
  }

  const calculateStreak = (data: TestAttempt[]) => {
    const dates = data
      .map(d => new Date(d.completed_at!).toDateString())
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())

    let streak = 0
    const today = new Date().toDateString()
    const yesterday = new Date(Date.now() - 86400000).toDateString()

    for (const date of dates) {
      if (date === today || date === yesterday) {
        streak++
      } else {
        break
      }
    }
    return streak
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-primary-600 text-2xl">Loading dashboard...</div>
      </div>
    )
  }

  const latestAttempt = attempts[0]
  const diagnosticTest = tests.find(t => t.test_type === 'diagnostic')
  const drillTests = tests.filter(t => t.test_type !== 'diagnostic')

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Header */}
      <header className="bg-white border-b border-surface-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <Link href="/dashboard" className="text-xl font-bold text-primary-600">GRE Prep</Link>
              <nav className="hidden md:flex items-center gap-6 text-sm">
                <Link href="/dashboard" className="text-surface-600 hover:text-primary-600 font-medium">Dashboard</Link>
                <Link href="/tests" className="text-surface-600 hover:text-primary-600">Tests</Link>
                <Link href="/vocab" className="text-surface-600 hover:text-primary-600">Vocab</Link>
                <Link href="/progress" className="text-surface-600 hover:text-primary-600">Progress</Link>
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-surface-600 hidden sm:block">
                {user?.email}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome & Quick Stats */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-surface-900">
                Welcome back, {user?.user_metadata?.full_name || 'Test Taker'}!
              </h1>
              <p className="text-surface-600">Here's your GRE prep overview</p>
            </div>
            {diagnosticTest && (
              <Link
                href={`/test/${diagnosticTest.id}`}
                className="btn-primary flex items-center gap-2"
              >
                <Target className="w-4 h-4" />
                Take Diagnostic
              </Link>
            )}
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Total Attempts"
              value={stats.totalAttempts}
              icon={<Target className="w-5 h-5" />}
              color="primary"
            />
            <StatCard
              label="Best Verbal"
              value={stats.bestVerbal > 0 ? `${stats.bestVerbal}/10` : '—'}
              icon={<Brain className="w-5 h-5" />}
              color="green"
            />
            <StatCard
              label="Best Quant"
              value={stats.bestQuant > 0 ? `${stats.bestQuant}/10` : '—'}
              icon={<TrendingUp className="w-5 h-5" />}
              color="blue"
            />
            <StatCard
              label="Study Streak"
              value={`${stats.studyStreak} days`}
              icon={<Clock className="w-5 h-5" />}
              color="orange"
            />
          </div>
        </div>

        {/* Latest Attempt */}
        {latestAttempt && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-surface-900">Latest Attempt</h2>
              <Link href="/history" className="text-sm text-primary-600 hover:underline">View all</Link>
            </div>
            <div className="card-hover p-6">
              <div className="grid md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-surface-900">{latestAttempt.total_score || 0}</div>
                  <div className="text-sm text-surface-500">Total Score (260-340)</div>
                </div>
                <div className="text-center border-l border-surface-200 pl-6 md:pl-0">
                  <div className="text-3xl font-bold" style={{ color: getScoreColor(latestAttempt.verbal_correct, latestAttempt.verbal_total) }}>
                    {latestAttempt.verbal_correct}/{latestAttempt.verbal_total}
                  </div>
                  <div className="text-sm text-surface-500">Verbal</div>
                </div>
                <div className="text-center border-l border-surface-200 pl-6 md:pl-0">
                  <div className="text-3xl font-bold" style={{ color: getScoreColor(latestAttempt.quant_correct, latestAttempt.quant_total) }}>
                    {latestAttempt.quant_correct}/{latestAttempt.quant_total}
                  </div>
                  <div className="text-sm text-surface-500">Quant</div>
                </div>
                <div className="text-center border-l border-surface-200 pl-6 md:pl-0">
                  <div className="text-sm text-surface-500">Completed</div>
                  <div className="text-lg font-medium text-surface-900">{formatDate(latestAttempt.completed_at!)}</div>
                  <div className="text-sm text-surface-500">{Math.floor((latestAttempt.time_spent_seconds || 0) / 60)} min</div>
                </div>
              </div>
              {latestAttempt.weak_topics && latestAttempt.weak_topics.length > 0 && (
                <div className="mt-4 pt-4 border-t border-surface-200">
                  <div className="text-sm font-medium text-surface-700 mb-2">Focus Areas:</div>
                  <div className="flex flex-wrap gap-2">
                    {latestAttempt.weak_topics.map((topic, i) => (
                      <span key={i} className="badge-warning">{topic}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Available Tests */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-surface-900">Available Tests</h2>
            <Link href="/tests" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tests.map((test) => (
              <TestCard key={test.id} test={test} />
            ))}
          </div>
        </section>

        {/* Quick Actions */}
        <section>
          <h2 className="text-xl font-semibold text-surface-900 mb-4">Quick Actions</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <ActionCard
              icon={<RefreshCw className="w-6 h-6" />}
              title="Retake Diagnostic"
              desc="Measure progress with a fresh diagnostic test"
              href={diagnosticTest ? `/test/${diagnosticTest.id}` : '#'}
              disabled={!diagnosticTest}
            />
            <ActionCard
              icon={<Brain className="w-6 h-6" />}
              title="Vocab Review"
              desc="Practice due words with spaced repetition"
              href="/vocab"
            />
            <ActionCard
              icon={<Trophy className="w-6 h-6" />}
              title="Full Mock Test"
              desc="Timed section-adaptive practice exam"
              href="/tests?type=full_mock"
            />
          </div>
        </section>
      </main>
    </div>
  )
}

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  const colors = {
    primary: 'bg-primary-100 text-primary-600',
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    orange: 'bg-orange-100 text-orange-600',
  }

  return (
    <div className="card-hover p-5">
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

function TestCard({ test }: { test: Test }) {
  const typeLabels = {
    diagnostic: 'Diagnostic',
    full_mock: 'Full Mock',
    section_drill: 'Section Drill',
    topic_drill: 'Topic Drill',
    vocab_set: 'Vocab Set',
  }

  const typeColors = {
    diagnostic: 'bg-primary-100 text-primary-700',
    full_mock: 'bg-purple-100 text-purple-700',
    section_drill: 'bg-blue-100 text-blue-700',
    topic_drill: 'bg-green-100 text-green-700',
    vocab_set: 'bg-orange-100 text-orange-700',
  }

  return (
    <Link href={`/test/${test.id}`} className="card-hover p-5 group">
      <div className="flex items-start justify-between mb-3">
        <span className={`badge ${typeColors[test.test_type]}`}>
          {typeLabels[test.test_type]}
        </span>
        {test.time_limit_minutes && (
          <span className="text-xs text-surface-500">{test.time_limit_minutes} min</span>
        )}
      </div>
      <h3 className="font-semibold text-surface-900 mb-1 group-hover:text-primary-600 transition-colors">
        {test.title}
      </h3>
      <p className="text-sm text-surface-500 mb-3 line-clamp-2">{test.description}</p>
      <div className="flex items-center justify-between text-xs text-surface-500">
        <span>{test.question_ids.length} questions</span>
        <span className="group-hover:text-primary-600">Start <ChevronRight className="w-3 h-3 inline" /></span>
      </div>
    </Link>
  )
}

function ActionCard({ icon, title, desc, href, disabled }: { icon: React.ReactNode; title: string; desc: string; href: string; disabled?: boolean }) {
  return (
    <Link
      href={disabled ? '#' : href}
      className={`card-hover p-5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
    >
      <div className="bg-primary-100 text-primary-600 p-3 rounded-lg mb-4 w-fit">
        {icon}
      </div>
      <h3 className="font-semibold text-surface-900 mb-1">{title}</h3>
      <p className="text-sm text-surface-500">{desc}</p>
    </Link>
  )
}