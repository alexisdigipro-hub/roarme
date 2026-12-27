import { Lens } from './ui.jsx'
import { locale, tr } from './i18n.js'
import { daysText } from './r2upload.js'

// the number and its word, in the app's language. Russian says "Дней: 7" in a line, so there the word comes from the browser
const parts = (d) => {
  const m = /^(\d+)\s+(.+)$/.exec(tr(daysText(d)))
  if (m) return [m[1], m[2]]
  const word = new Intl.NumberFormat(locale(), { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(d).find((x) => x.type === 'unit')
  return [d, word?.value || '']
}

/* How long a RoarTransfer link stays (Alex, 27 Dec 2026, version 4 of https://claude.ai/artifact/4Mp8Hp55Ueg3rEUZgDNvQG): one bar,
   every choice of the one who sends in one row and equal, the number large with its word under it. The Transfer window and Full
   Quality both use it. over(plan): a choice that cannot take what is being sent */
export function DayBar({ plans, days, onPick, over }) {
  return (
    <div role="radiogroup" aria-label="How long the link lasts">
      <Lens as="div" className="ldb" dep={days}>
        {plans.map((x) => {
          const [n, word] = parts(x.days)
          return (
            <button key={x.days} type="button" role="radio" aria-checked={days === x.days} aria-label={daysText(x.days)} disabled={!!over?.(x)} className={days === x.days ? 'on' : ''} onClick={() => onPick(x.days)}>
              <b>{n}</b><small data-raw="">{word}</small>
            </button>
          )
        })}
      </Lens>
    </div>
  )
}
