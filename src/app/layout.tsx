import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { AuthProvider } from '@/lib/supabase-client'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'GRE Prep Platform',
  description: 'Personalized GRE preparation with diagnostic tests, targeted drills, and progress tracking',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body className="min-h-screen bg-surface-50">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}