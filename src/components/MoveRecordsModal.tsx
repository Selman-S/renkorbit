import { loadMoveRecords } from '../game/moveRecords';
import { ModalCard } from './ModalCard';
import './MoveRecordsModal.css';

interface MoveRecordsModalProps {
  open: boolean;
  onClose: () => void;
  /** `at` of the board just finished, to mark it in the list */
  highlightAt?: string;
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

export function MoveRecordsModal({ open, onClose, highlightAt }: MoveRecordsModalProps) {
  const records = open ? loadMoveRecords() : [];

  return (
    <ModalCard
      open={open}
      onClose={onClose}
      titleId="move-records-title"
      title="12’lik Rekorlar"
      subtitle={<p className="move-records__sub">En az hamleyle biten 12×12 tahtaların</p>}
      anchor="contained"
    >
      {records.length === 0 ? (
        <p className="modal-card__empty">Henüz kayıt yok. 12×12 bir tahta bitir, listeyi başlat!</p>
      ) : (
        <ol className="move-records">
          {records.map((record, i) => (
            <li
              key={`${record.at}-${i}`}
              className={`move-records__row${record.at === highlightAt ? ' move-records__row--new' : ''}`}
            >
              <span className="move-records__rank">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
              <strong className="move-records__moves">{record.moves} hamle</strong>
              <span className="move-records__gap">{i > 0 && `+${record.moves - records[0].moves}`}</span>
              <time className="move-records__date" dateTime={record.at}>
                {formatDate(record.at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </ModalCard>
  );
}
