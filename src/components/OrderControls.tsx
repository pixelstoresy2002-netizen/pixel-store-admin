import { ChevronDown, ChevronUp } from 'lucide-react';

export default function OrderControls({ index, count, up, down, onMove }: {
  index: number; count: number; up: string; down: string; onMove: (direction: -1 | 1) => void;
}) {
  return <span className="order-controls">
    <button type="button" aria-label={up} title={up} disabled={index === 0} onClick={() => onMove(-1)}>
      <ChevronUp size={18} strokeWidth={2} aria-hidden="true" />
    </button>
    <button type="button" aria-label={down} title={down} disabled={index >= count - 1} onClick={() => onMove(1)}>
      <ChevronDown size={18} strokeWidth={2} aria-hidden="true" />
    </button>
  </span>;
}
