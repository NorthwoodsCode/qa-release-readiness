import { useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { assess } from '../domain/decision'
import {
  fresh,
  reduce,
  dates,
  disclosure,
  limitations,
  tabs,
  selectedRelease,
  type Action,
} from '../state/session'
import { Context, Icon, Mark, Toolbar, Export } from './common'
import { Review } from './review'
import { Recap } from './recap'
import { Brief, Capacity, Details, Portfolio } from './portfolio'
import { Evidence } from './evidence'

const themeKey = 'qa-release-readiness.theme'
const themes = {
  light: { name: 'Light', icon: 'sun' },
  dark: { name: 'Dark', icon: 'moon' },
  evergreen: { name: 'Evergreen', icon: 'leaf' },
} as const
type Theme = keyof typeof themes

function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(themeKey)
    if (value === 'dark' || value === 'evergreen') return value
  } catch {
    // Offline files and restricted browsers may block storage.
  }
  return 'light'
}

function ThemePicker() {
  const [theme, setTheme] = useState(savedTheme)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  function choose(value: Theme) {
    setTheme(value)
    try {
      localStorage.setItem(themeKey, value)
    } catch {
      // The current tab still uses the selected theme.
    }
  }
  return (
    <div className="theme-picker">
      <Icon name={themes[theme].icon} />
      <select
        aria-label="Theme"
        title="Theme"
        value={theme}
        onChange={(event) => choose(event.currentTarget.value as Theme)}
      >
        {Object.entries(themes).map(([value, { name }]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <Icon name="down" size={16} />
    </div>
  )
}

function App() {
  const [s, dispatch] = useReducer(reduce, undefined, fresh)
  const [resetKey, reset] = useState(0)
  const main = useRef<HTMLElement>(null)
  const busy = useRef(false)
  const current = selectedRelease(s)
  function send(a: Action) {
    if (a.type === 'run') {
      if (busy.current) return
      busy.current = true
      setTimeout(() => {
        busy.current = false
      }, 450)
    }
    if (a.type === 'reset') {
      reset((n) => n + 1)
      busy.current = false
    }
    dispatch(a)
  }
  useLayoutEffect(() => {
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [s.page, s.stage, s.section, current.runId, resetKey])
  const status = [
    s.page,
    s.page === 'Evidence' ? s.section : '',
    s.page === 'Review' ? s.stage : '',
    current.release,
    current.runId,
    assess(current).decision,
    'Business ' + current.proof.business,
    'Operations ' + current.proof.operations,
    s.page === 'Review' ? dates[s.day] : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const page = s.page
  return (
    <Context.Provider value={{ s, send }}>
      <div className={page === 'Decision recap' ? 'application with-recap' : 'application'}>
        <header>
          <div className="wrap">
            <div className="brand">
              <Mark />
              <div>
                Release Readiness
                <small>When passing tests don't tell the whole story.</small>
              </div>
            </div>
            <nav aria-label="Dashboard">
              {tabs.map((t) => (
                <button
                  key={t}
                  aria-current={
                    (page === 'Details' || page === 'Decision recap' ? 'All releases' : page) === t
                      ? 'page'
                      : undefined
                  }
                  onClick={() => send({ type: 'navigate', page: t })}
                >
                  <Icon name={t} />
                  {t}
                </button>
              ))}
            </nav>
            <div className="utility">
              <button className="simulation" onClick={() => send({ type: 'navigate', page: 'About' })}>
                <Icon name="info" size={16} />
                <span>Independent simulation&nbsp;· Synthetic data</span>
              </button>
              <ThemePicker />
              <button className="quiet reset" onClick={() => send({ type: 'reset' })}>
                <Icon name="reset" />
                Reset
              </button>
            </div>
          </div>
        </header>
        <div className="sr" role="status" aria-live="polite">
          {status}
        </div>
        <main className="wrap" ref={main} tabIndex={-1} key={resetKey}>
          {page === 'Review' && <Review />}
          {page === 'Decision recap' && <Recap />}
          {page === 'All releases' && <Portfolio />}
          {page === 'Capacity' && <Capacity />}
          {page === 'Evidence' && <Evidence />}
          {page === 'Details' && <Details />}
          {page === 'About' && (
            <>
              <Toolbar over="Independent simulation · Synthetic data" title="About this review" />
              <section className="panel reading">
                <h2>2027 Dental Open Enrollment</h2>
                <p>{disclosure}</p>
                <p>
                  This fictional case asks whether an active enrollment reflects the approved plan. It assumes
                  processing has finished. Eligibility describes the example on the selected date. It provides
                  no insurance guidance.
                </p>
                <p>{limitations}</p>
                <p>
                  All actions are local. Refresh or Reset starts over. Export JSON to save the decision
                  record.
                </p>
                <button onClick={() => send({ type: 'navigate', page: 'Review' })}>
                  <Icon name="back" />
                  Return to review
                </button>
              </section>
            </>
          )}
          {page === 'Release brief' && (
            <Toolbar title="Release brief" over="US Letter · Portrait">
              <button
                onClick={() => send({ type: 'navigate', page: s.briefFromReview ? 'Review' : 'Details' })}
              >
                <Icon name="back" />
                Back
              </button>
              <Export />
              <button className="primary" onClick={() => window.print()}>
                <Icon name="print" />
                Print / Save PDF
              </button>
            </Toolbar>
          )}
          {page === 'Review' && (
            <button
              className="quiet guide"
              aria-expanded={s.guidance}
              onClick={() => send({ type: 'guide' })}
            >
              <Icon name="info" />
              {s.guidance ? 'Hide' : 'Show'} guidance
            </button>
          )}
        </main>
      </div>
      {page !== 'Decision recap' && (
        <div className={page === 'Release brief' ? 'printView shown' : 'printView'}>
          <Brief />
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
