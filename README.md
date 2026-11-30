# GRE Prep Platform

A personalized GRE preparation platform with diagnostic tests, targeted drills, vocab spaced repetition, and progress tracking.

## Features

- 🎯 **Diagnostic Test** - 20-question adaptive baseline covering Verbal & Quant
- 📚 **Targeted Drills** - Topic-specific practice (algebra, geometry, vocab, RC, etc.)
- 📊 **Progress Tracking** - Score trends, weak/strong areas, study streaks
- 🧠 **Spaced Repetition Vocab** - 1000+ GRE words with SM-2 algorithm
- 👨‍🏫 **Coach Oversight** - Mentor dashboard to assign drills and monitor progress
- 🏆 **Full-Length Mocks** - Timed section-adaptive practice exams

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS
- **Backend**: Supabase (PostgreSQL, Auth, Real-time)
- **Deployment**: Vercel (frontend), Supabase (database)
- **State**: Zustand for client state, Supabase for server state

## Quick Start

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Go to **Settings > API** and copy:
   - Project URL
   - Anon (public) key
3. Go to **SQL Editor** and run the schema from `supabase-schema.sql`
4. Go to **Authentication > Providers** and enable Email/Password

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 4. Deploy to Vercel

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

## Project Structure

```
gre-prep/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── page.tsx           # Landing page
│   │   ├── auth/              # Sign up / sign in
│   │   ├── dashboard/         # User dashboard
│   │   ├── test/[id]/         # Test taking interface
│   │   ├── results/[id]/      # Results review
│   │   └── vocab/             # Spaced repetition vocab
│   ├── lib/
│   │   ├── supabase.ts        # Types & server client
│   │   ├── supabase-client.tsx # Auth context & client
│   │   └── utils.ts           # Helpers
│   └── globals.css            # Tailwind + custom styles
├── supabase-schema.sql        # Database schema
└── package.json
```

## Database Schema

Key tables:
- `profiles` - User profiles (extends auth.users)
- `questions` - Question bank with metadata
- `tests` - Test definitions (diagnostic, mocks, drills)
- `test_attempts` - User attempts with answers & scoring
- `vocab_words` - GRE vocabulary
- `user_vocab_progress` - SM-2 spaced repetition state
- `study_assignments` - Coach-assigned drills

## Adding Questions

1. Go to Supabase Dashboard > Table Editor > `questions`
2. Insert new rows with:
   - `section`: verbal | quant | writing
   - `type`: text_completion, sentence_equivalence, reading_comprehension, multiple_choice, etc.
   - `difficulty`: easy | medium | hard
   - `topic`: algebra, geometry, vocab, percentages, etc.
   - `prompt`: question text
   - `options`: JSON array for MCQ
   - `correct_answer`: index or array for multi-select
   - `explanation`: detailed explanation
   - `tags`: array for filtering

3. Add to a test by updating `tests.question_ids` array

## Vocab Management

1. Insert words into `vocab_words` table
2. Set `frequency_rank` for priority ordering
3. Users automatically get spaced repetition reviews

## Admin Access

The admin email `netflixbanadiya@gmail.com` has elevated permissions for:
- Managing study assignments
- Viewing all user progress
- Creating tests and questions

## Development

```bash
# Run dev server
npm run dev

# Build for production
npm run build

# Lint
npm run lint

# Type check
npx tsc --noEmit
```

## License

MIT