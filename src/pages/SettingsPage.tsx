import { useEffect, useState } from 'react'
import { db, getSettings, saveSettings, type Settings } from '../db'

const BACKUP_VERSION = 1

const APP_URL = location.href.split('#')[0]

/** A daily repeating calendar event with an alert: the phone's calendar sends the notification. */
function reminderIcs(time: string) {
  const [h, m] = time.split(':')
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hangul Daily//EN', 'BEGIN:VEVENT',
    `UID:hangul-daily-${Date.now()}@local`, `DTSTAMP:${ymd}T000000`, `DTSTART:${ymd}T${h}${m}00`, 'DURATION:PT15M',
    'RRULE:FREQ=DAILY', 'SUMMARY:한국어 · Korean study (10–15 min)', `DESCRIPTION:Open Hangul Daily: ${APP_URL}`, `URL:${APP_URL}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time for Korean! Even 10 minutes counts.', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join(String.fromCharCode(13, 10))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = 'hangul-daily-reminder.ics'
  a.click()
}

function googleCalendarLink(time: string) {
  const [h, m] = time.split(':').map(Number)
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const start = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(h)}${p(m)}00`
  const endD = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m + 15)
  const end = `${endD.getFullYear()}${p(endD.getMonth() + 1)}${p(endD.getDate())}T${p(endD.getHours())}${p(endD.getMinutes())}00`
  const q = new URLSearchParams({ action: 'TEMPLATE', text: '한국어 · Korean study (10–15 min)', details: `Open Hangul Daily: ${APP_URL}`, dates: `${start}/${end}`, recur: 'RRULE:FREQ=DAILY' })
  return `https://calendar.google.com/calendar/render?${q}`
}

async function exportBackup() {
  const data = {
    app: 'hangul-daily',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cards: await db.cards.toArray(),
    notes: await db.notes.toArray(),
    reviews: await db.reviews.toArray(),
    days: await db.days.toArray(),
    kv: await db.kv.toArray(),
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `hangul-daily-backup-${data.exportedAt.slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  await db.kv.put({ key: 'lastBackup', value: data.exportedAt })
}

async function importBackup(file: File) {
  const data = JSON.parse(await file.text())
  if (data.app !== 'hangul-daily') throw new Error('This is not a Hangul Daily backup file.')
  for (const c of data.cards) {
    if (c.srs) {
      c.srs.dueAt = new Date(c.srs.dueAt)
      c.srs.lastReviewAt = c.srs.lastReviewAt ? new Date(c.srs.lastReviewAt) : null
    }
  }
  await db.transaction('rw', [db.cards, db.notes, db.reviews, db.days, db.kv], async () => {
    await Promise.all([db.cards.clear(), db.notes.clear(), db.reviews.clear(), db.days.clear(), db.kv.clear()])
    await db.cards.bulkPut(data.cards)
    await db.notes.bulkPut(data.notes)
    await db.reviews.bulkPut(data.reviews)
    await db.days.bulkPut(data.days)
    await db.kv.bulkPut(data.kv)
  })
}

export function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null)
  const [msg, setMsg] = useState('')
  const [lastBackup, setLastBackup] = useState<string | null>(null)

  useEffect(() => {
    getSettings().then(setS)
    db.kv.get('lastBackup').then((r) => setLastBackup((r?.value as string) ?? null))
  }, [])

  if (!s) return <div className="page">Loading…</div>

  const update = (patch: Partial<Settings>) => {
    const n = { ...s, ...patch }
    setS(n)
    saveSettings(patch)
  }

  const url = location.href.split('#')[0]
  const task = `schtasks /create /tn "Hangul Daily" /sc daily /st ${s.reminderTime} /tr "cmd /c start \\"\\" \\"${url}\\"" /f`

  return (
    <div className="page">
      <h1>Settings</h1>

      <section className="card">
        <h3>Daily load</h3>
        <label className="field">
          <span>New items per day</span>
          <input className="input" type="number" min={0} max={40} value={s.newPerDay} onChange={(e) => update({ newPerDay: Number(e.target.value) })} />
          <span className="muted small">8 fits a 15-minute day. Each new word adds ~5–8 reviews/day later. Raise it only if reviews feel light.</span>
        </label>
        <label className="field">
          <span>Maximum reviews per day</span>
          <input className="input" type="number" min={10} max={500} value={s.reviewCap} onChange={(e) => update({ reviewCap: Number(e.target.value) })} />
          <span className="muted small">Protects bad days from piling up. Extra due cards wait for tomorrow.</span>
        </label>
        <label className="field">
          <span>Daily goal (minutes)</span>
          <input className="input" type="number" min={5} max={120} value={s.dailyGoalMin} onChange={(e) => update({ dailyGoalMin: Number(e.target.value) })} />
        </label>
      </section>


      <section className="card">
        <h3>Morning trigger</h3>
        <label className="field">
          <span>Study time</span>
          <input className="input" type="time" value={s.reminderTime} onChange={(e) => update({ reminderTime: e.target.value })} />
        </label>
        <p>
          <strong>Daily notification:</strong> the app can't send notifications by itself without a server, so it uses your phone's calendar: a 15-minute event every day at this time, with an alert and a link to the app.
        </p>
        <div className="row gap wrap">
          <a className="btn primary" href={googleCalendarLink(s.reminderTime)} target="_blank" rel="noreferrer">
            Add to Google Calendar
          </a>
          <button className="btn" onClick={() => reminderIcs(s.reminderTime)}>
            Download for iPhone / other calendars (.ics)
          </button>
        </div>
        <p className="muted small">Changed the time? Delete the old event in your calendar and add it again.</p>
        <p className="muted small">
          Tie it to something you already do every morning ("after my coffee, I open Hangul Daily"). To have Windows open the app automatically at this time, paste this into PowerShell once:
        </p>
        <pre className="code">{task}</pre>
        <button className="btn small" onClick={() => navigator.clipboard.writeText(task).then(() => setMsg('Command copied.'))}>
          Copy command
        </button>
      </section>

      <section className="card">
        <h3>Backup (move progress between PC and phone)</h3>
        <p className="muted small">Your progress lives only in this browser. Export a backup file regularly, and import it on the other device. Last backup: {lastBackup ? new Date(lastBackup).toLocaleString() : 'never'}.</p>
        <div className="row gap wrap">
          <button className="btn primary" onClick={() => exportBackup().then(() => setMsg('Backup downloaded.'))}>
            Export backup
          </button>
          <label className="btn">
            Import backup
            <input
              type="file"
              accept="application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                if (!confirm('Importing replaces ALL progress on this device with the backup. Continue?')) return
                try {
                  await importBackup(f)
                  setMsg('Backup imported. Reloading…')
                  setTimeout(() => location.reload(), 800)
                } catch (err) {
                  setMsg(String(err))
                }
              }}
            />
          </label>
        </div>
      </section>
      {msg && <div className="toast">{msg}</div>}
    </div>
  )
}
