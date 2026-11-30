/** Sub-navigation for everything Hangul: the lesson, the ear drills and typing. */
export function HangulTabs({ on }: { on: 'lesson' | 'drills' | 'typing' }) {
  const tabs: [typeof on, string, string][] = [
    ['lesson', '#/hangul', 'Lesson: letters & rules'],
    ['drills', '#/drills', 'Ear & reading drills'],
    ['typing', '#/keyboard', 'Korean typing'],
  ]
  return (
    <div className="tabs">
      {tabs.map(([id, href, label]) => (
        <a key={id} href={href} className={`tab ${id === on ? 'on' : ''}`}>
          {label}
        </a>
      ))}
      <a href="#/rules" className="tab">Your rule library</a>
    </div>
  )
}
