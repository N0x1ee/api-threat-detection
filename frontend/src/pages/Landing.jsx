import { motion } from 'framer-motion'
import { useContext } from 'react'
import { ArrowRight, Gauge, ShieldCheck, Sparkles, Layers, Eye } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import PacketPreview from '../components/PacketPreview'
import Brand from '../components/Brand'
import { Button } from '../components/ui'

const fade = {
  hidden: { opacity: 0, y: 18 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.08 } }),
}

export default function Landing() {
  const { state, dispatch } = useContext(AppContext)
  const signIn = () => dispatch({ type: 'SET_PAGE', page: 'login' })

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
      <div className="pointer-events-none absolute inset-0 paper" />
      <div className="pointer-events-none absolute -left-32 top-24 h-96 w-96 rounded-full bg-[var(--accent)] opacity-[0.07] blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-[var(--warm)] opacity-[0.06] blur-3xl" />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Brand />
        <nav className="hidden items-center gap-7 text-sm text-[var(--muted)] md:flex">
          <a href="#how" className="hover:text-[var(--ink)]">How it works</a>
          <a href="#inspect" className="hover:text-[var(--ink)]">What you see</a>
          <a href="#status" className="hover:text-[var(--ink)]">System</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => dispatch({ type: 'SET_THEME', theme: state.theme === 'dark' ? 'light' : 'dark' })}>
            {state.theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
          <Button onClick={signIn}>Sign in <ArrowRight size={15} /></Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-6">
        <section className="grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div>
            <motion.div variants={fade} initial="hidden" animate="show" custom={0}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--allowed)]" />
              Capstone project · 2026
            </motion.div>

            <motion.h1 variants={fade} initial="hidden" animate="show" custom={1}
              className="font-display max-w-2xl text-[clamp(2.8rem,6vw,5.2rem)] leading-[0.95]">
              See every request.<br />
              Understand every verdict.
            </motion.h1>

            <motion.p variants={fade} initial="hidden" animate="show" custom={2}
              className="mt-6 max-w-xl text-base leading-relaxed text-[var(--muted)]">
              AI Threat Detection is a local console for inspecting API traffic, comparing the
              expected and decided outcome, and reading the reason behind every block.
            </motion.p>

            <motion.div variants={fade} initial="hidden" animate="show" custom={3} className="mt-8 flex flex-wrap items-center gap-3">
              <Button onClick={signIn} className="px-5 py-3">Open the console <ArrowRight size={15} /></Button>
              <a href="#how" className="text-sm text-[var(--muted)] underline-offset-4 hover:underline">See how it works</a>
            </motion.div>

            <motion.div variants={fade} initial="hidden" animate="show" custom={4} className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              {[
                ['4', 'attack families'],
                ['3', 'detection agents'],
                ['<1 ms', 'fast filter'],
              ].map(([value, label]) => (
                <div key={label} className="border-l border-[var(--line)] pl-3">
                  <div className="text-xl font-semibold">{value}</div>
                  <div className="text-xs text-[var(--muted)]">{label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.15 }}>
            <PacketPreview />
          </motion.div>
        </section>

        <section id="how" className="border-t border-[var(--line)] py-16">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">How it works</div>
              <h2 className="font-display mt-2 text-4xl">A short path from request to reason.</h2>
            </div>
            <p className="hidden max-w-sm text-sm text-[var(--muted)] md:block">
              Every request is inspected in the same order. Only suspicious traffic reaches the models.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              [Gauge, '01', 'Fast filter', 'Known endpoints and clean payloads are cleared in under a millisecond.'],
              [Layers, '02', 'Three agents', 'Anomaly, payload, and behaviour models score the request independently.'],
              [Eye, '03', 'Decision and reason', 'The scores are combined into ALLOW, FLAG or BLOCK with a plain-English explanation.'],
            ].map(([Icon, step, title, text], i) => (
              <motion.div key={title} variants={fade} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i}
                className="group rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 transition hover:-translate-y-0.5 hover:border-[var(--accent)]">
                <div className="flex items-center justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]">
                    <Icon size={18} />
                  </div>
                  <span className="text-xs text-[var(--muted)]">{step}</span>
                </div>
                <h3 className="mt-5 font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="inspect" className="border-t border-[var(--line)] py-16">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">What you can inspect</div>
              <h2 className="font-display mt-2 max-w-md text-4xl">The numbers behind the decision.</h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--muted)]">
                Open any request to see each agent's score, confidence, weight, the exact payload
                text that triggered it, and the time spent at every stage.
              </p>
              <div className="mt-8 flex items-center gap-3 text-sm text-[var(--muted)]">
                <ShieldCheck size={16} className="text-[var(--accent)]" />
                Built for a local demo, not a production deployment.
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Agent scores', 'Score, confidence, and weight for anomaly, payload, and behaviour.'],
                ['Payload evidence', 'The tokens and character windows that influenced the model.'],
                ['Stage timings', 'Fast filter, agents, aggregation, and explanation in milliseconds.'],
                ['Expected vs decided', 'The dataset label next to the verdict the system produced.'],
              ].map(([title, text], i) => (
                <motion.div key={title} variants={fade} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <Sparkles size={15} className="text-[var(--warm)]" />
                  <h3 className="mt-3 text-sm font-medium">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="status" className="mb-20 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">System status</div>
              <h2 className="font-display mt-2 text-3xl">Ready for a supervised demo.</h2>
              <p className="mt-2 max-w-xl text-sm text-[var(--muted)]">
                The console runs locally with Flask and SQLite. The behaviour LSTM is trained;
                the payload CNN is research-only and not used.
              </p>
            </div>
            <Button onClick={signIn} className="px-5 py-3">Sign in <ArrowRight size={15} /></Button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[var(--line)] px-6 py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-[var(--muted)]">
          <span>AI Threat Detection · Capstone project · 2026</span>
          <span>Flask · SQLite · React</span>
        </div>
      </footer>
    </div>
  )
}