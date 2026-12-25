import { useState } from 'react';
import { ArrowRight, CircleDot, CircleHelp, Crosshair, Grid2X2, TextCursorInput } from 'lucide-react';
import { api } from '../../services/api';
import type { GameType } from '../app/types';

interface GameSelectionPageProps {
  learningSessionId: string;
  onBack: () => void;
  onStartGame: (gameSessionId: string, type: GameType) => void;
}

const gameCards: Array<{ type: GameType; title: string; description: string; icon: typeof Grid2X2; className: string }> = [
  { type: 'MEMORY', title: 'משחק זיכרון', description: 'מתאימים בין מילה באנגלית לפירוש שלה.', icon: Grid2X2, className: 'game-color-green' },
  { type: 'TARGET_SHOOTING', title: 'קליעה למטרה', description: 'בוחרים את התרגום הנכון בין מטרות.', icon: Crosshair, className: 'game-color-coral' },
  { type: 'BASKETBALL', title: 'קליעה לסל', description: 'קולעים לסל עם הפירוש המתאים.', icon: CircleDot, className: 'game-color-blue' },
  { type: 'SENTENCE_COMPLETION', title: 'השלמת משפט', description: 'משלימים מילה חסרה מתוך משפטי הפרק.', icon: TextCursorInput, className: 'game-color-amber' },
];

export const GameSelectionPage = ({ learningSessionId, onBack, onStartGame }: GameSelectionPageProps) => {
  const [startingType, setStartingType] = useState<GameType | null>(null);
  const [error, setError] = useState('');

  const startGame = async (type: GameType) => {
    setStartingType(type);
    setError('');
    try {
      const response = await api.post('/games/sessions', { learningSessionId, gameType: type });
      onStartGame(response.data.gameSession.id, type);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? 'לא הצלחנו להתחיל את המשחק.');
    } finally {
      setStartingType(null);
    }
  };

  return (
    <div className="page-content game-selection-page">
      <button className="back-link" onClick={onBack}><ArrowRight size={16} /> חזרה למפגש</button>
      <div className="page-heading"><div><p className="eyebrow">תרגול מתוך המילים שלך</p><h1>באיזה משחק נתחיל?</h1><p className="page-subtitle">כל המשחקים משתמשים במילים ובמשפטים של הפרק.</p></div><span className="heading-symbol"><CircleHelp size={23} /></span></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <div className="game-choice-grid">
        {gameCards.map(({ type, title, description, icon: Icon, className }) => (
          <button key={type} className="game-choice" onClick={() => startGame(type)} disabled={startingType !== null}>
            <span className={`game-choice-icon ${className}`}><Icon size={23} /></span>
            <span className="game-choice-copy"><strong>{title}</strong><small>{description}</small></span>
            <span className="game-choice-arrow">{startingType === type ? 'מכינים…' : <ArrowRight size={17} />}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
