import { Link } from 'react-router'
import { ArrowRight, Brain, Moon, NotebookPen, Sun, Timer, Volume2 } from 'lucide-react'
import { getTheme, toggleTheme, type Theme } from '../../lib/theme'
import { MODEL_GUIDE } from '../lib/modelGuide'
import { useState } from 'react'
import { motion } from 'motion/react'

import { BRAND, TAGLINE } from '../../shared/config'
import { Logo, Mark } from '../components/Shell'
import { Button } from '../components/ui'

const PILLARS = [
  {
    icon: Timer,
    title: 'Focus timer',
    body: 'Pomodoro, deep work, or stopwatch. Track your daily goal and streak without breaking flow.',
  },
  {
    icon: Volume2,
    title: 'Ambient mixer',
    body: 'Layer rain, brown noise, café murmur, fireplace, and a warm pad. Presets for deep study.',
  },
  {
    icon: NotebookPen,
    title: 'Smart notes',
    body: 'Write in markdown, import documents, and keep everything offline-first in your browser.',
  },
  {
    icon: Brain,
    title: 'AI tutor',
    body: 'Explains and simplifies your notes, finds gaps, writes practice questions, and checks the answers you write.',
  },
]

export function Landing() {
  const [theme, setTheme] = useState<Theme>(() => getTheme())
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <button onClick={() => setTheme(toggleTheme())} aria-label="Toggle theme" className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface hover:text-fg">
            {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </button>
        <Link to="/app">
          <Button variant="primary" size="sm">
            Launch app <ArrowRight className="size-4" />
          </Button>
        </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[1120px] px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-[12px] font-medium text-muted shadow-card">
              <Mark size={16} className="rounded-[5px]" />
              {BRAND}
            </div>
            <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[64px]">
              A calm workspace for focus, sound, and notes.
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">{TAGLINE}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/app">
                <Button variant="primary" size="md" className="h-11 px-5 text-[15px]">
                  Launch app <ArrowRight className="size-4" />
                </Button>
              </Link>
              <a href="#pillars" className="text-[14px] font-medium text-muted hover:text-fg">
                See what's inside
              </a>
            </div>
          </motion.div>
        </section>

        <section className="mx-auto max-w-[1120px] px-5 pb-16 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden rounded-card shadow-pop"
          >
            <img src="/images/study-lofi.jpg" alt="A student studying with lofi music using FocusFlow AI" className="w-full" loading="lazy" />
          </motion.div>
        </section>

        <section id="pillars" className="mx-auto max-w-[1120px] px-5 pb-24 sm:px-8">
          <div className="mb-10 max-w-xl">
            <h2 className="text-[26px] font-semibold tracking-[-0.02em] sm:text-[32px]">Four pillars, one quiet room.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Everything you need to stay in flow — and nothing that pulls you out.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p, i) => (
              <motion.article
                key={p.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-card bg-surface p-5 shadow-card transition-shadow hover:shadow-pop"
              >
                <div className="grid size-10 place-items-center rounded-[10px] bg-accent-soft text-accent">
                  <p.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold">{p.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{p.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-5 pb-16 sm:px-8">
          <div className="rounded-card bg-surface p-6 shadow-card sm:p-8">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">What the AI tutor does</h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
              It works from your own notes and explains them back to you — inside the app, not on this page.
            </p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              <li>
                <p className="text-[13.5px] font-semibold">Explains and simplifies</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">Rewrites dense notes into plain study notes, keeping every definition, formula and number.</p>
              </li>
              <li>
                <p className="text-[13.5px] font-semibold">Finds what you are missing</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">Checks coverage, points to thin sections and asks the follow-up questions you should be able to answer.</p>
              </li>
              <li>
                <p className="text-[13.5px] font-semibold">Writes practice questions</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">Generates descriptive, exam-style questions from the note you have open.</p>
              </li>
              <li>
                <p className="text-[13.5px] font-semibold">Checks your written answer</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">You write a full answer in the app; the tutor marks it correct, partly correct or incorrect, and shows what a strong answer would include.</p>
              </li>
            </ul>
            <p className="mt-6 text-[12px] text-faint">
              Runs inside your browser — no account, no API key, and your notes never leave your device.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-5 pb-16 sm:px-8">
          <div className="rounded-card bg-surface p-6 shadow-card sm:p-8">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Five free models, one picker</h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
              Pick the model that fits your device and your question. Each one downloads once and is then cached
              in your browser.
            </p>
            <ul className="mt-5 divide-y divide-line">
              {MODEL_GUIDE.map((m) => (
                <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold">{m.name}</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{m.bestFor}</p>
                  </div>
                  <p className="shrink-0 text-[12px] text-faint">{m.size} · {m.speed}</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[12px] leading-relaxed text-faint">
              Each model has four thinking levels: Low, Med, High and Max. Max makes the model reason in steps and
              check the notes before it answers, which is slower but more careful.
            </p>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto flex max-w-[1120px] flex-col items-start gap-6 px-5 py-16 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h2 className="text-[24px] font-semibold tracking-[-0.02em]">Ready to focus?</h2>
              <p className="mt-2 text-[14px] text-muted">Open the workspace and start your first session.</p>
            </div>
            <Link to="/app">
              <Button variant="primary" size="md" className="h-11 px-5 text-[15px]">
                Launch app <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-6 text-[12px] text-faint sm:px-8">
          <div className="flex items-center gap-2">
            <Mark size={18} className="rounded-[6px]" />
            <span>{BRAND}</span>
          </div>
          <span>Built for calm, deep work.</span>
        </div>
      </footer>
    </div>
  )
}