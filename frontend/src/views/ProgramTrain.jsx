import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { exerciseNameText, fmtNum } from '../lib/format.js'
import { exOr } from '../lib/exercises.js'
import { effortOf, setsRepsOf } from '../lib/history.js'
import { programmeStatus, programmeWeekView, rpeAs } from '../lib/programmes.js'
import { startFlow } from '../sheets.jsx'
import { Button } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { RunningCard } from './Programmes.jsx'

const STATE_TAG = {
  done: () => ({ text: t('Done'), cls: 'done' }),
  next: () => ({ text: t('Up next'), cls: 'acc' }),
  missed: () => ({ text: t('Missed'), cls: '' }),
}

function aimText(aim, S) {
  const effort = effortOf(S)
  const rpes = (aim.rpes || (aim.rpe != null ? [aim.rpe] : [])).map(r => rpeAs(r, effort))
  const lo = Math.min(...rpes.map(r => r.v)), hi = Math.max(...rpes.map(r => r.v))
  const rpe = rpes.length ? `${rpes[0].k} ${lo === hi ? fmtNum(lo) : `${fmtNum(lo)}–${fmtNum(hi)}`}` : ''
  return [aim.pct != null ? `${fmtNum(aim.pct)}%` : '', rpe].filter(Boolean).join(' · ')
}

function ExerciseList({ S, session }) {
  return <div className="prog-day-ex">
    {session.items.map((x, i) => {
      const aim = aimText(session.aims[i], S)
      return <div key={i} className="prog-day-row">
        <span className="grow">{exerciseNameText(exOr(x.id))}</span>
        <span className="dim">{setsRepsOf(x)}{aim ? ' · ' + aim : ''}</span>
      </div>
    })}
  </div>
}

function DayRow({ S, session, open, onToggle }) {
  const routine = S.routines.find(r => r.id === session.rid)
  const tag = STATE_TAG[session.state]?.()
  return <div className={'prog-day' + (session.state === 'done' ? ' is-done' : '')}>
    <button type="button" className="prog-day-head" aria-expanded={open} onClick={onToggle}>
      <span className="prog-day-n">{session.state === 'done' ? <Icon name="check" /> : session.day}</span>
      <span className="grow prog-name">{routine?.name}</span>
      {tag && <span className={'tag ' + tag.cls}>{tag.text}</span>}
      <Icon name={open ? 'chevronUp' : 'chevronDown'} className="chev" />
    </button>
    {open && <ExerciseList S={S} session={session} />}
  </div>
}

export default function ProgramTrain({ S }) {
  const nav = useNavigate()
  const st = programmeStatus(S)
  const [picked, setPicked] = useState(null)
  const [opened, setOpened] = useState(null)
  if (!st) return null
  const week = picked ?? st.week
  const view = programmeWeekView(S, week)
  const next = programmeWeekView(S, st.week)?.sessions.find(x => x.state === 'next')
  const nextRoutine = next && S.routines.find(r => r.id === next.rid)
  const start = rid => (S.active ? nav('/workout') : startFlow([rid]))
  const pickWeek = n => { setPicked(n); setOpened(null) }

  return <>
    <RunningCard S={S} nav={nav} />
    {next && <div className="card prog-next">
      <div className="lbl2">{t('Up next')} · {t('Week {0}', st.week)}, {t('Day {0}', next.day)}</div>
      <div className="ttl prog-name">{nextRoutine?.name}</div>
      <ExerciseList S={S} session={next} />
      <Button variant="primary" icon="play" style={{ marginTop: 12 }} onClick={() => start(next.rid)}>
        {S.active ? t('Resume') : t('Start workout')}
      </Button>
    </div>}
    <div className="chips prog-weeks-pick" role="group" aria-label={t('Weeks')}>
      {st.programme.weeks.map((_, i) => <button key={i} type="button" aria-pressed={week === i + 1}
        className={'chip' + (week === i + 1 ? ' on' : '') + (st.week === i + 1 ? ' now' : '')}
        onClick={() => pickWeek(i + 1)}>{t('Week {0}', i + 1)}</button>)}
    </div>
    {view?.deload && <div className="small dim prog-deload">{t('Deload week')}</div>}
    <div className="list prog-days">
      {view?.sessions.map(x => <DayRow key={x.day} S={S} session={x} open={opened === x.day}
        onToggle={() => setOpened(o => (o === x.day ? null : x.day))} />)}
    </div>
    {!view?.sessions.length && <div className="empty">{t('This programme has no routines on its schedule.')}</div>}
  </>
}
