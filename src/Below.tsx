import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { Icon, Reveal, type IconName } from './ui'
import Deco from './Deco'
import VideoPlayer from './result/VideoPlayer'
import './result/result.css'
import './more.css'
import { FootScene, Ridge, Sprig } from './grove/Scenes'

const spring = { type: 'spring', stiffness: 110, damping: 15 } as const
// cards swing up into place, as if they were lying on the ground
const rise: Variants = { hidden: { opacity: 0, y: 70, rotateX: -38, scale: .9, transformPerspective: 900 }, show: { opacity: 1, y: 0, rotateX: 0, scale: 1, transformPerspective: 900, transition: spring } }
const side: Variants = { hidden: (n: number) => ({ opacity: 0, x: n % 2 ? 90 : -90, rotate: n % 2 ? 5 : -5 }), show: { opacity: 1, x: 0, rotate: 0, transition: spring } }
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

const extras: [IconName, string, string][] = [
  ['spark', 'HD you can choose', 'Pick the sharpest version TikTok has, or a smaller file to save data.'],
  ['photo', 'Live Photos that move', 'Save a Live Photo as MP4 or GIF, or keep just the still picture.'],
  ['music', 'Sound on its own', 'Listen first, then save the audio as an MP3.'],
  ['copy', 'Caption without hashtags', 'One tap copies the words and leaves the tags behind.'],
  ['link', 'Messy links are fine', 'Paste the whole share message. The link is picked out for you.'],
  ['heart', 'Nothing to sign up for', 'No account and no app. Open the page and paste.'],
]

export type Play = 'bamboo' | 'trick' | 'jump' | 'wardrobe'
const toys: [Play, IconName, string, string, string][] = [
  ['bamboo', 'staff', 'Bamboo stunts', 'Five of them: windmill, toss, helicopter, vault and swordsman.', 'Do a stunt'],
  ['trick', 'music', 'Little tricks', 'Leave him alone and he finds things to do. Or ask for one.', 'Show a trick'],
  ['wardrobe', 'shirt', 'Wardrobe', 'Hats, glasses, neckwear and more. He keeps what you pick.', 'Dress him up'],
]

export default function Below({ onAsk, onTop, onPlay, note }: { onAsk: () => void; onTop: () => void; onPlay: (what: Play) => void; note: (t: string, i?: IconName) => void }) {
  const [asked, setAsked] = useState(0)
  return <>
    <section id="tutorial">
      <Ridge flip />
      <Reveal text="Watch how it works" />
      <Sprig />
      <motion.figure className="tut" {...group(.1)}>
        <motion.div variants={rise}><VideoPlayer src="/tutorial.mp4" poster="/tutorial.jpg" note={note} /></motion.div>
        <motion.figcaption variants={rise}>Recorded on this site with a sample video, so you see the real buttons.</motion.figcaption>
      </motion.figure>
    </section>

    <section id="how">
      <Ridge />
      <Reveal text="How to download" />
      <Sprig />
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
      <Ridge flip />
      <Reveal text="What you can save" />
      <Sprig />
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
      <Ridge />
      <Reveal text="Small things that help" />
      <Sprig />
      <motion.ul className="extras" {...group(.07)}>
        {extras.map(([icon, title, text], n) => <motion.li key={title} custom={n} variants={side}>
          <Deco />
          <b><Icon name={icon} /></b>
          <div><h3>{title}</h3><p>{text}</p></div>
        </motion.li>)}
      </motion.ul>
    </section>

    <section>
      <Ridge flip />
      <Reveal text="Play with the panda" />
      <Sprig />
      <motion.div className="toys" {...group(.12)}>
        {toys.map(([what, icon, title, text, label]) => <motion.article key={what} variants={rise}>
          <Deco />
          <div className={`toy toy-${what}`} aria-hidden="true"><i /><Icon name={icon} /></div>
          <h3>{title}</h3>
          <p>{text}</p>
          <button type="button" onClick={() => onPlay(what)}>{label}</button>
        </motion.article>)}
      </motion.div>
    </section>

    <section>
      <Ridge />
      <Reveal text="Questions people ask" />
      <Sprig />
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
      <motion.img src="/favicon.svg" alt="" width="92" height="92" variants={rise} />
      <motion.strong variants={rise}>BambooClip</motion.strong>
      <motion.p variants={rise}>Only save videos you made or have permission to use.</motion.p>
      <motion.button type="button" variants={rise} onClick={onTop}><Icon name="chev" />Back to the top</motion.button>
      <FootScene />
    </motion.footer>
  </>
}
