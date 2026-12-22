import { IN_UNIVERSE, machineView, reveal, wakeHud } from '@/content/world';
import { HUD_IDS, VISION_BOX_COUNT } from './hud-ids';
import styles from './story-hud.module.css';

/**
 * Fixed overlays for the story beats that belong to the 3D layer (fx/hud-sync.tsx positions and fades them
 * every frame): the opening's scanner reticle and amber flash, the machine's wake scan, and the machine-view
 * detection boxes. Decorative fiction, so aria-hidden; they never show without WebGL or under reduced motion.
 */
export function StoryHud() {
  return (
    <div className={styles.hud} aria-hidden="true">
      <div id={HUD_IDS.flash} className={styles.flash} />

      <div id={HUD_IDS.reticle} className={styles.reticle} data-on="false">
        <span className={styles.reticleLabel}>{reveal.scanning}</span>
      </div>

      <div id={HUD_IDS.wake} className={styles.wake} data-on="false">
        <div className={styles.band} />
        <div className={styles.wakeCard}>
          <p className={styles.wakeUnit}>{wakeHud.unit}</p>
          <p className={styles.wakeAlert}>{wakeHud.alert}</p>
          <p className={styles.wakeTag}>{IN_UNIVERSE}</p>
        </div>
      </div>

      <div id={HUD_IDS.vision} className={styles.vision} data-on="false">
        <span className={styles.frame} />
        <p className={styles.visionHead}>
          <span className={styles.rec} />
          <span>{machineView.feed}</span>
          <span className={styles.visionTag}>{machineView.tracking}</span>
          <span className={styles.visionTag}>{IN_UNIVERSE}</span>
        </p>
        <p className={styles.visionLost}>{machineView.lost}</p>
        {Array.from({ length: VISION_BOX_COUNT }, (_, i) => (
          <div key={i} className={styles.box} data-box={i} data-on="false">
            <span className={styles.boxLabel} data-label="" />
          </div>
        ))}
      </div>
    </div>
  );
}
