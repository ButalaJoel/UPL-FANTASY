import { buildQuiz, useSeasonStats, useTable } from '@kiwanja/client';
import clsx from 'clsx';
import { Check, HelpCircle, RotateCcw, X } from 'lucide-react';
import { useMemo, useState } from 'react';

/** "UPL Quiz": three quick questions built from this week's real table and stats. */
export function QuizCard() {
  const table = useTable();
  const stats = useSeasonStats();
  const quiz = useMemo(() => buildQuiz(table.data?.rows, stats.data), [table.data, stats.data]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  if (!quiz.length) return null;
  const done = quiz.every((_, i) => answers[i] != null);
  const score = quiz.filter((q, i) => answers[i] === q.answer).length;
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gold-50 text-gold-600">
            <HelpCircle className="h-5 w-5" />
          </span>
          <div>
            <div className="font-display font-bold">UPL Quiz</div>
            <div className="text-xs text-ink/50">Built from this week&apos;s table and stats</div>
          </div>
        </div>
        {done && (
          <button onClick={() => setAnswers([])} className="flex items-center gap-1 text-xs font-semibold text-pitch">
            <RotateCcw className="h-3.5 w-3.5" /> Again
          </button>
        )}
      </div>
      <div className="space-y-4">
        {quiz.map((q, qi) => (
          <div key={qi}>
            <div className="mb-2 text-sm font-semibold">
              {qi + 1}. {q.q}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {q.options.map((o, oi) => {
                const picked = answers[qi];
                const shown = picked != null;
                const right = oi === q.answer;
                return (
                  <button
                    key={o}
                    disabled={shown}
                    onClick={() => setAnswers((a) => Object.assign([...a], { [qi]: oi }))}
                    className={clsx(
                      'flex items-center justify-between gap-1 rounded-xl px-3 py-2 text-left text-xs font-semibold ring-1 transition',
                      !shown && 'bg-white ring-ink/10 hover:ring-pitch',
                      shown && right && 'bg-win-50 text-win-700 ring-win/40',
                      shown && !right && picked === oi && 'bg-clay-50 text-clay-600 ring-clay/30',
                      shown && !right && picked !== oi && 'bg-white text-ink/40 ring-ink/5',
                    )}
                  >
                    <span className="line-clamp-2">{o}</span>
                    {shown && right && <Check className="h-4 w-4 shrink-0" />}
                    {shown && !right && picked === oi && <X className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {done && (
        <div className="mt-4 rounded-xl bg-pitch-50 px-3 py-2 text-center text-sm font-bold text-pitch-700">
          You scored {score} out of {quiz.length}
        </div>
      )}
    </div>
  );
}
