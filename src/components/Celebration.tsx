import { useEffect } from 'react';

interface Props {
  show: boolean;
  onDone: () => void;
}

export default function Celebration({ show, onDone }: Props) {
  useEffect(() => {
    if (show) {
      const t = setTimeout(() => {
        onDone();
      }, 2500);
      return () => clearTimeout(t);
    }
  }, [show, onDone]);

  if (!show) return null;

  return (
    <div className="celebration">
      <div className="celebration-inner">🏆 Nový osobní rekord!</div>
    </div>
  );
}
