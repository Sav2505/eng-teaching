import { useState } from 'react';
import { Eye, RotateCw, ServerOff } from 'lucide-react';

interface UnavailablePageProps {
  onRetry: () => Promise<void>;
  onPreview: () => void;
}

export const UnavailablePage = ({ onRetry, onPreview }: UnavailablePageProps) => {
  const [isRetrying, setIsRetrying] = useState(false);
  const retry = async () => {
    setIsRetrying(true);
    await onRetry();
    setIsRetrying(false);
  };

  return (
    <main className="unavailable-page" dir="rtl">
      <span className="unavailable-icon"><ServerOff size={28} /></span>
      <p className="eyebrow">חיבור לשירות הלמידה</p>
      <h1>השרת לא זמין כרגע</h1>
      <p>כדי להיכנס, צריך להפעיל את שרת ה-Backend ולחבר אותו למסד הנתונים.</p>
      <button className="button button-primary" onClick={retry} disabled={isRetrying}><RotateCw size={17} className={isRetrying ? 'spin' : ''} />בדיקה מחדש</button>
      <button className="button button-outline preview-entry-button" onClick={onPreview}><Eye size={17} />צפייה בממשק ללא נתונים</button>
    </main>
  );
};
