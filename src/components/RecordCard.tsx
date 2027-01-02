import { hasReachedMaxBoard } from '../game/endless';
import { getMoveTarget, loadRecordAttempt } from '../game/moveRecords';
import './DailyCard.css';

interface RecordCardProps {
  onPlay: () => void;
  onOpenList: () => void;
}

/** Direct way into a 12-color board; appears once endless has got that far */
export function RecordCard({ onPlay, onOpenList }: RecordCardProps) {
  if (!hasReachedMaxBoard()) return null;

  const target = getMoveTarget();
  const attempt = loadRecordAttempt();
  const goal = `${target.isRecord ? 'Rekorun' : 'İlk hedef'}: ${target.moves} hamle`;

  return (
    <section className="daily-card daily-card--weekly" aria-label="12’lik rekor">
      <span className="daily-card__icon" aria-hidden>
        🎯
      </span>
      <div className="daily-card__body">
        <span className="daily-card__title">12’lik Rekor</span>
        <span className="daily-card__sub">{goal}</span>
        {attempt && <span className="daily-card__countdown">Yarım deneme: {attempt.moves} hamle</span>}
      </div>
      <div className="daily-card__actions">
        <button type="button" className="daily-card__btn daily-card__btn--primary" onClick={onPlay}>
          {attempt ? 'Devam Et' : 'Başla'}
        </button>
        <button type="button" className="daily-card__btn" onClick={onOpenList}>
          En iyiler
        </button>
      </div>
    </section>
  );
}
