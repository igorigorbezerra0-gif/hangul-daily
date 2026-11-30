import { useEffect, useState } from 'react'
import { db, getSettings, saveSettings, type Settings } from '../db'
import { exportBackup, importBackup } from '../backup'
import { extraVoice, setExtraVoice, speak } from '../audio'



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
        <h3>Voice</h3>
        <p className="small">All audio uses a female neural voice. For ear training you can add a male voice to the listening drills (hearing two speakers helps you recognize sounds, not one person).</p>
        <label className="check">
          <input
            type="checkbox"
            defaultChecked={extraVoice()}
            onChange={(e) => {
              setExtraVoice(e.target.checked)
              if (e.target.checked) speak('달', { voice: 1 })
            }}
          />
          Add the male voice in listening drills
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
        <p className="muted small">
          Your progress lives only on this device. Export on one device, import on the other: importing <strong>merges</strong> (nothing on this device is deleted; for each card the most recent review wins). On the phone, Export opens the share menu (WhatsApp, Drive…). Last backup:{' '}
          {lastBackup ? new Date(lastBackup).toLocaleString() : 'never'}.
        </p>
        <div className="row gap wrap">
          <button className="btn primary" onClick={() => exportBackup().then((r) => setMsg(r === 'shared' ? 'Backup shared.' : 'Backup downloaded.'))}>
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
                try {
                  const r = await importBackup(f)
                  setMsg(`Merged: ${r.cards} cards updated, ${r.reviews} reviews added. Reloading…`)
                  setTimeout(() => location.reload(), 800)
                } catch (err) {
                  setMsg(String(err))
                }
              }}
            />
          </label>
        </div>
      </section>
      <section className="card">
        <h3>Privacy and usage</h3>
        <p>Lessons, skill goals and achievements run on this device. The app stores your progress in this browser and makes no AI requests for these features.</p>
        <p>Practice recordings stay in memory until you leave the exercise. Downloading a take keeps an audio file. The optional live speech check may send your voice to your browser’s recognition provider.</p>
        <p>Backups are readable files containing study history and any monthly notes you entered. Choose a private destination when you export. Copying a conversation prompt puts familiar words on your clipboard. Pasting it into a chat shares that text with the service you choose.</p>
        <p>GitHub serves the public app and lesson audio and can log access, including your IP address. When a model clip is unavailable, playback uses your device’s speech engine.</p>
      </section>
      {msg && <div className="toast">{msg}</div>}
    </div>
  )
}
