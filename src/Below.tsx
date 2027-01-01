import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { Icon, Reveal, type IconName } from './ui'
import Deco from './Deco'

const rise: Variants = { hidden: { opacity: 0, y: 34, scale: .96 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 120, damping: 16 } } }
const group = (gap: number) => ({ initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: .15 }, variants: { show: { transition: { staggerChildren: gap } } } }) as const

const shot = {
  copy: <><div className="s-video"><i /></div><div className="s-pill"><Icon name="link" />Copy link</div></>,
  paste: <><div className="s-field"><Icon name="link" /><span>vt.tiktok.com/ZS…</span></div><div className="s-btn"><Icon name="paste" />Paste</div></>,
  save: <><div className="s-file"><b>MP4</b></div><div className="s-tray"><Icon name="down" /></div></>,
}
const steps: [keyof typeof shot, string, string][] = [
  ['copy', 'Copy the link', 'Open the video in TikTok, tap Share, then tap Copy link.'],
  ['paste', 'Paste it here', 'Tap the Paste button, then Download.'],
  ['save', 'Save the file', 'Watch the preview, pick a quality and save it.'],
]

const Kind = ({ name, icon, title, text, children }: { name: string; icon: IconName; title: string; text: string; children: ReactNode }) =>
  <motion.article className={`kd kd-${name}`} variants={rise}>
    <Deco />
    <div className="kd-art" aria-hidden="true">{children}</div>
    <h3><Icon name={icon} />{title}</h3>
    <p>{text}</p>
  </motion.article>

const faq: [IconName, string, string][] = [
  ['heart', 'Does it cost anything?', 'No. It is free and you don’t need an account.'],
  ['bolt', 'Do I need to install an app?', 'No. It runs in your browser on phones and computers.'],
  ['down', 'Where does the file go?', 'To your browser’s Downloads folder. On iPhone, look in the Files app.'],
  ['photo', 'Can I save photo posts and Live Photos?', 'Yes. Save one picture or all of them, and Live Photos as MP4 or GIF. A Live video can be shorter here than in the TikTok app.'],
  ['link', 'Why won’t my link work?', 'The post may be private or deleted. Check that it still opens, then copy the link again from TikTok’s Share menu.'],
  ['share', 'Can I use the videos anywhere?', 'The video still belongs to the person who made it. Ask them before you post it again.'],
]

export default function Below({ onAsk, onTop }: { onAsk: () => void; onTop: () => void }) {
  const [asked, setAsked] = useState(0)
  return <>
    <section id="how">
      <Reveal text="How to download" />
      <motion.ol className="how" {...group(.18)}>
        {steps.map(([art, title, text], n) => <motion.li key={art} variants={rise}>
          <Deco />
          <div className={`shot shot-${art}`} aria-hidden="true">{shot[art]}</div>
          <b className="how-n">{n + 1}</b>
          <h3>{title}</h3>
          <p>{text}</p>
        </motion.li>)}
      </motion.ol>
    </section>

    <section>
      <Reveal text="What you can save" />
      <motion.div className="kd-grid" {...group(.14)}>
        <Kind name="video" icon="video" title="Video" text="MP4 without the watermark, in HD when TikTok has it.">
          <div className="kd-screen"><i /><span /></div><b>HD</b>
        </Kind>
        <Kind name="photo" icon="photo" title="Photo slides" text="Swipe through a photo post. Save one picture or all of them, Live Photos included.">
          <i /><i /><i /><b>LIVE</b>
        </Kind>
        <Kind name="sound" icon="music" title="Sound" text="Keep the audio as an MP3 and preview it before you save.">
          <div className="kd-disc" /><div className="kd-wave">{Array.from({ length: 18 }, (_, n) => <i key={n} style={{ height: `${28 + Math.abs(Math.sin(n * 1.3)) * 68}%`, transitionDelay: `${n * .03}s` }} />)}</div>
        </Kind>
      </motion.div>
    </section>

    <section>
      <Reveal text="Questions people ask" />
      <motion.div className="qa" {...group(.08)}>
        {[0, 1].map(col => <div key={col} className="qa-col">
          {faq.map(([icon, q, a], n) => n % 2 !== col ? null : <motion.div key={q} className={asked === n ? 'open' : ''} variants={rise}>
            <Deco />
            <button type="button" aria-expanded={asked === n} onClick={() => { setAsked(asked === n ? -1 : n); onAsk() }}><b><Icon name={icon} /></b><span>{q}</span><i className="plus" /></button>
            <AnimatePresence initial={false}>{asked === n && <motion.div className="answer" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}><p>{a}</p></motion.div>}</AnimatePresence>
          </motion.div>)}
        </div>)}
      </motion.div>
    </section>

    <motion.footer className="grove-foot" {...group(.12)}>
      <Deco />
      <i className="gf-moon" aria-hidden="true" />
      <svg className="gf-bamboo" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {[[14, 30], [40, 80], [70, 130], [330, 120], [362, 55], [388, 96]].map(([x, y]) => <g key={x}>
          <path d={`M${x} 200V${y}`} style={{ stroke: 'var(--p3)' }} strokeWidth="9" strokeLinecap="round" />
          <path d={`M${x} 200V${y}`} style={{ stroke: 'var(--p0)' }} strokeWidth="9" strokeDasharray="3 33" />
          <path d={`M${x} ${y! + 14}q18-16 34-10q-14 14-34 10M${x} ${y! + 44}q-18-14-34-6q14 13 34 6`} style={{ fill: 'var(--p4)' }} />
        </g>)}
      </svg>
      <motion.img src="/favicon.svg" alt="" width="92" height="92" variants={rise} />
      <motion.strong variants={rise}>BambooClip</motion.strong>
      <motion.p variants={rise}>Only save videos you made or have permission to use.</motion.p>
      <motion.button type="button" variants={rise} onClick={onTop}><Icon name="chev" />Back to the top</motion.button>
    </motion.footer>
  </>
}
