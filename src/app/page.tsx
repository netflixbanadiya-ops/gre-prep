'use client'

import { useAuth } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import Link from 'next/link'
import { ArrowRight, Target, Brain, TrendingUp, Clock, Shield } from 'lucide-react'

export default function HomePage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard')
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-primary-600 text-2xl">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary-50 via-white to-surface-50 py-20 lg:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-primary-100 text-primary-700 px-4 py-2 rounded-full text-sm font-medium mb-6 animate-in">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
              </span>
              Diagnostic test now available • Track progress • Personalized drills
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-surface-900 tracking-tight mb-6 animate-in">
              Master the GRE with
              <span className="text-primary-600"> Smart Prep</span>
            </h1>

            <p className="text-lg sm:text-xl text-surface-600 mb-10 max-w-2xl mx-auto animate-in">
              Baseline diagnostic → Targeted drills → Progress tracking → Test day confidence.
              Built for busy professionals who need efficient, data-driven preparation.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-in">
              <Link
                href="/auth"
                className="btn-primary text-lg px-8 py-3"
              >
                Start Free Diagnostic
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="#features"
                className="btn-secondary text-lg px-8 py-3"
              >
                How It Works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 lg:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
              Everything You Need to Reach Your Target Score
            </h2>
            <p className="text-lg text-surface-600 max-w-2xl mx-auto">
              Not just practice questions — a complete adaptive system that learns your weaknesses and assigns exactly what you need.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Target,
                title: 'Baseline Diagnostic',
                desc: '20-question adaptive test covering all GRE sections. 30 minutes. Instant scoring with detailed weak-area analysis.',
              },
              {
                icon: Brain,
                title: 'Targeted Drills',
                desc: 'Topic-specific practice sets (algebra, geometry, vocab, RC, etc.). Assigned based on your diagnostic gaps.',
              },
              {
                icon: TrendingUp,
                title: 'Progress Tracking',
                desc: 'Visual dashboards showing score trends, topic mastery, time management, and projected test-day score.',
              },
              {
                icon: Clock,
                title: 'Spaced Repetition Vocab',
                desc: '1000+ high-frequency GRE words with SM-2 algorithm. Reviews scheduled at optimal intervals.',
              },
              {
                icon: Shield,
                title: 'Coach Oversight',
                desc: 'Your mentor sees every attempt, assigns custom drills, and adjusts your study plan weekly.',
              },
              {
                icon: Clock,
                title: 'Full-Length Mocks',
                desc: 'Timed section-adaptive practice tests mirroring the real GRE. Build stamina and pacing.',
              },
            ].map((feature, i) => (
              <div key={i} className="card-hover p-6 animate-in" style={{ animationDelay: `${i * 100}ms` }}>
                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-primary-600" />
                </div>
                <h3 className="text-xl font-semibold text-surface-900 mb-2">{feature.title}</h3>
                <p className="text-surface-600">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 lg:py-28 bg-surface-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
              Your Path to 325+
            </h2>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            {[
              { step: 1, title: 'Take Diagnostic', desc: '30-min adaptive test. Get instant Verbal/Quant breakdown and weak topics.' },
              { step: 2, title: 'Get Study Plan', desc: 'Auto-generated weekly plan with targeted drills for your lowest topics.' },
              { step: 3, title: 'Daily Practice', desc: '15-30 min/day: vocab reviews + topic drills. Progress tracked automatically.' },
              { step: 4, title: 'Mock & Refine', desc: 'Full-length timed mocks every 2 weeks. Plan adjusts based on results.' },
            ].map((step) => (
              <div key={step.step} className="relative">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-xl font-bold">
                  {step.step}
                </div>
                <div className="pt-16 text-center">
                  <h3 className="text-xl font-semibold text-surface-900 mb-2">{step.title}</h3>
                  <p className="text-surface-600">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28 bg-primary-600">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
            Ready to Find Your Baseline?
          </h2>
          <p className="text-primary-100 text-lg mb-8">
            Take the free diagnostic test now. 20 questions, 30 minutes, instant results.
            No credit card required.
          </p>
          <Link
            href="/auth"
            className="inline-flex items-center gap-2 bg-white text-primary-600 px-8 py-3 rounded-lg font-semibold text-lg hover:bg-primary-50 transition-colors"
          >
            Start Diagnostic Test
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-surface-900 text-surface-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p>GRE Prep Platform — Built for serious test-takers</p>
        </div>
      </footer>
    </div>
  )
}