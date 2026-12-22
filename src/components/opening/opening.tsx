import Link from 'next/link';
import { profile } from '@/content/profile';
import { archive, eras, IN_UNIVERSE, reveal, signal, subtitles } from '@/content/world';
import { EntryGate, IntroDirector } from './opening-client';
import { Hotspot } from './hotspot';
import styles from './opening.module.css';

/**
 * Runs before the stages are parsed: if the intro will play, hide the stages and show the entry gate on
 * black until the client takes over. It never hides anything for reduced motion, deep links, restored
 * scroll, or a second visit this session, and it un-hides after 4 s if JavaScript never hydrates.
 * Injects a <style> into <head> (React tolerates extra head nodes) instead of touching attributes React hydrates.
 */
const PRE_PAINT = `(function(){try{var w=window,d=document;var r=w.matchMedia('(prefers-reduced-motion: reduce)').matches||/[?&]motion=reduce/.test(w.location.search);var seen=false;try{seen=!!sessionStorage.getItem('atf-intro-seen')}catch(e){}if(r||w.location.hash||(w.scrollY||0)>40||seen){w.__atfIntro='skip';return}var s=d.createElement('style');s.id='atf-intro-pending';s.textContent='[data-scene=opening] [data-stage],[data-scene=opening] [data-stage] > *{opacity:0}#atf-gate{display:grid}#atf-curtain{opacity:1;visibility:visible}';d.head.appendChild(s);w.__atfIntro='pending';setTimeout(function(){if(w.__atfIntro==='pending'){var e=d.getElementById('atf-intro-pending');if(e)e.remove();w.__atfIntro='timeout'}},4000)}catch(e){}})();`;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function buildStamp(date = new Date()) {
  return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')} // ${date.getFullYear()}`;
}

/**
 * The opening: entry gate (first visit) → 00 The World → 01 The Last Signal → 02 the character reveal card.
 * All text is server-rendered; the timeline, the gate and the sound are progressive enhancement.
 */
export function Opening() {
  const [first, ...rest] = profile.name.toUpperCase().split(' ');
  const stamp = buildStamp();
  return (
    <section id="top" data-scene="opening" className={styles.opening} aria-labelledby="hero-title">
      <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      <div id="atf-curtain" className={styles.curtain} aria-hidden="true" />
      <IntroDirector />

      <div className={styles.stage00} data-stage="00">
        <p className={styles.archive}>
          <span data-anim="type">{archive.title} {'// '}{archive.code}</span>
        </p>
        <ul className={styles.status} role="list">
          {archive.status.map((line) => <li key={line} data-anim="line">{line}</li>)}
          <li data-anim="line"><time dateTime={stamp}>{stamp}</time></li>
        </ul>
        <ol className={styles.eras} role="list" aria-label="The story so far (fiction)">
          {eras.map((era, i) => (
            <li key={era.id} data-anim="era">
              <span className={styles.eraIndex}>0{i + 1}</span>
              <span className={styles.eraName}>{era.name}</span>
              <span className={styles.eraText}>{era.text}{i === 0 && <> <span className="tag-iu">{IN_UNIVERSE}</span></>}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.stage01} data-stage="01">
        <p className={styles.detected} data-anim="type">{signal.detected}</p>
        <h1 id="hero-title" className={styles.name}>
          <span className={styles.nameMask}><span data-anim="name">{first}</span></span>{' '}
          <span className={styles.nameMask}><span data-anim="name">{rest.join(' ')}</span></span>
        </h1>
        <p className={styles.tagline} data-anim="fade">“{signal.tagline}”</p>
        <p className={styles.role} data-anim="fade">{signal.role}</p>
        <div className={styles.ctas} data-anim="fade">
          <a className={styles.primary} href="#dead-city">{signal.ctaPrimary} <span aria-hidden="true">→</span></a>
          <Link className={styles.secondary} href="/resume/">{signal.ctaSecondary}</Link>
        </div>
        <p className={styles.meta} data-anim="fade">
          <span>{signal.log}</span>
          <span>{signal.location} <span className="tag-iu">{IN_UNIVERSE}</span></span>
          <span className={styles.stable}>{signal.transmission}</span>
        </p>
      </div>

      <div className={styles.stage02} data-stage="02">
        <div className={styles.card} data-anim="block">
          <p className={styles.cardHead}><span>{reveal.head}</span> <span className="tag-iu">{IN_UNIVERSE}</span></p>
          <dl className={styles.cardFields}>
            <div data-anim="term"><dt>{reveal.subject}</dt><dd>{profile.name.toUpperCase()}</dd></div>
            {reveal.fields.map((field) => (
              <div key={field.label} data-anim="term"><dt>{field.label}</dt><dd>{field.value}</dd></div>
            ))}
          </dl>
          <p className={styles.cardPlain} data-anim="term">
            <a href="#dead-city">{reveal.plain} <span aria-hidden="true">↓</span></a>
          </p>
        </div>
      </div>

      {/* The film's subtitles. The same story is in the list above, so this copy is for the eyes only. */}
      <div className={styles.subtitles} aria-hidden="true">
        {subtitles.map((line) => <p key={line.text} data-subtitle="">{line.text}</p>)}
      </div>

      <Hotspot />
      <EntryGate />
    </section>
  );
}
