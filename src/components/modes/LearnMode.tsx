import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Volume2, X } from 'lucide-react';
import { Flashcard, StudySet } from '../../types/vocab';
import { isWrittenAnswerMatch, shuffleArray, speakText } from '../../utils/storage';

interface LearnModeProps {
  set: StudySet;
  onUpdateCardProgress: (cardId: string, known: boolean) => void;
  onResetSetProgress: () => void;
}

type QuestionType = 'mc' | 'written';

interface LearnQuestion {
  card: Flashcard;
  type: QuestionType;
  prompt: string;
  answer: string;
  options: string[];
}

const ROUND_SIZE = 7;

export const LearnMode: React.FC<LearnModeProps> = ({
  set,
  onUpdateCardProgress,
  onResetSetProgress,
}) => {
  const [answerWith, setAnswerWith] = useState<'term' | 'definition'>('term');
  const [roundQueue, setRoundQueue] = useState<LearnQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [typedInput, setTypedInput] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    userAnswer: string;
  } | null>(null);
  const [roundSummary, setRoundSummary] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const buildRound = useCallback(
    (modeAnswerWith: 'term' | 'definition') => {
      if (set.cards.length === 0) return [];
      // Prioritize unseen & learning cards first, just like Quizlet Learn
      const unmastered = set.cards.filter((c) => c.status !== 'mastered');
      const pool = unmastered.length > 0 ? unmastered : set.cards;
      const chosen = shuffleArray(pool).slice(0, Math.min(ROUND_SIZE, pool.length));

      return chosen.map((card): LearnQuestion => {
        const useWritten = card.streak >= 1 || set.cards.length < 4;
        const prompt = modeAnswerWith === 'term' ? card.definition : card.term;
        const answer = modeAnswerWith === 'term' ? card.term : card.definition;

        const distractors = shuffleArray(
          set.cards.filter((other) => other.id !== card.id)
        )
          .slice(0, 3)
          .map((other) => (modeAnswerWith === 'term' ? other.term : other.definition));

        const options = shuffleArray([answer, ...distractors]);

        return {
          card,
          type: useWritten ? 'written' : 'mc',
          prompt,
          answer,
          options,
        };
      });
    },
    [set.cards]
  );

  useEffect(() => {
    setRoundQueue(buildRound(answerWith));
    setQIndex(0);
    setTypedInput('');
    setSelectedOption(null);
    setFeedback(null);
    setRoundSummary(false);
  }, [set.id, answerWith]);

  const currentQuestion = roundQueue[qIndex] ?? null;

  useEffect(() => {
    if (currentQuestion?.type === 'written' && !feedback) {
      inputRef.current?.focus();
    }
  }, [currentQuestion, feedback]);

  const submitMultipleChoice = useCallback(
    (choice: string) => {
      if (!currentQuestion || feedback) return;
      const correct = choice === currentQuestion.answer;
      setSelectedOption(choice);
      setFeedback({ correct, userAnswer: choice });
      onUpdateCardProgress(currentQuestion.card.id, correct);
    },
    [currentQuestion, feedback, onUpdateCardProgress]
  );

  const submitWritten = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || feedback) return;
    const trimmed = typedInput.trim();
    if (!trimmed) return;
    const correct = isWrittenAnswerMatch(trimmed, currentQuestion.answer);
    setFeedback({ correct, userAnswer: trimmed });
    onUpdateCardProgress(currentQuestion.card.id, correct);
  };

  const handleOverrideCorrect = () => {
    if (!currentQuestion || !feedback || feedback.correct) return;
    onUpdateCardProgress(currentQuestion.card.id, true);
    setFeedback({ ...feedback, correct: true });
  };

  const handleContinue = useCallback(() => {
    if (!currentQuestion) return;
    // If wrong, re-queue at end of current round so user learns it before finishing
    if (feedback && !feedback.correct) {
      setRoundQueue((prev) => [...prev, currentQuestion]);
    }
    if (qIndex + 1 >= roundQueue.length && !(feedback && !feedback.correct)) {
      setRoundSummary(true);
    } else {
      setQIndex((i) => i + 1);
    }
    setTypedInput('');
    setSelectedOption(null);
    setFeedback(null);
  }, [currentQuestion, feedback, qIndex, roundQueue.length]);

  // Keyboard shortcuts 1-4 for MC, Enter to continue
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentQuestion || roundSummary) return;
      if (feedback) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleContinue();
        }
        return;
      }
      if (currentQuestion.type === 'mc') {
        const num = Number(e.key);
        if (num >= 1 && num <= currentQuestion.options.length) {
          e.preventDefault();
          submitMultipleChoice(currentQuestion.options[num - 1]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, feedback, roundSummary, handleContinue, submitMultipleChoice]);

  const masteryStats = useMemo(() => {
    const mastered = set.cards.filter((c) => c.status === 'mastered').length;
    const learning = set.cards.filter((c) => c.status === 'learning').length;
    const unseen = set.cards.length - mastered - learning;
    return { mastered, learning, unseen };
  }, [set.cards]);

  if (set.cards.length < 2) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center max-w-xl mx-auto">
        <h2 className="font-display text-xl font-semibold text-[#111827]">
          Add at least 2 cards for Learn mode
        </h2>
        <p className="text-sm text-[#4B5563] mt-1.5">
          Learn mode adapts between multiple choice and written recall across your terms.
        </p>
      </div>
    );
  }

  if (roundSummary) {
    const allMastered = masteryStats.mastered === set.cards.length;
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto">
        <p className="text-xs font-medium text-[#1D4ED8]">
          {allMastered ? 'Set mastered' : 'Round complete'}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] mt-1">
          {allMastered
            ? `You know all ${set.cards.length} terms!`
            : 'Keep going—you are building momentum.'}
        </h2>

        <div className="mt-6 grid grid-cols-3 gap-4 py-5 border-y border-[#E2E6EC] tabular-nums">
          <div>
            <span className="block text-xs text-[#6B7280]">Mastered</span>
            <span className="text-xl font-semibold text-[#059669]">{masteryStats.mastered}</span>
          </div>
          <div>
            <span className="block text-xs text-[#6B7280]">Familiar</span>
            <span className="text-xl font-semibold text-[#D97706]">{masteryStats.learning}</span>
          </div>
          <div>
            <span className="block text-xs text-[#6B7280]">Remaining</span>
            <span className="text-xl font-semibold text-[#111827]">{masteryStats.unseen}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setRoundQueue(buildRound(answerWith));
              setQIndex(0);
              setRoundSummary(false);
            }}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
          >
            {allMastered ? 'Practice Another Round' : 'Continue Learning'}
          </button>

          {masteryStats.mastered > 0 && (
            <button
              type="button"
              onClick={() => {
                onResetSetProgress();
                setTimeout(() => {
                  setRoundQueue(buildRound(answerWith));
                  setQIndex(0);
                  setRoundSummary(false);
                }, 0);
              }}
              className="px-4 py-2.5 text-sm font-medium text-[#4B5563] hover:text-[#111827] border border-[#E2E6EC] rounded-lg inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Progress
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Round Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs text-[#4B5563] tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-sm text-[#111827]">
            Question {qIndex + 1} of {roundQueue.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {masteryStats.mastered} of {set.cards.length} mastered
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[#6B7280]">Answer with:</span>
          <div className="inline-flex p-0.5 bg-[#EAECEF] rounded-md">
            <button
              type="button"
              onClick={() => setAnswerWith('term')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                answerWith === 'term' ? 'bg-white text-[#111827]' : 'text-[#4B5563]'
              }`}
            >
              Term
            </button>
            <button
              type="button"
              onClick={() => setAnswerWith('definition')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                answerWith === 'definition' ? 'bg-white text-[#111827]' : 'text-[#4B5563]'
              }`}
            >
              Definition
            </button>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-[#E2E6EC] rounded-full overflow-hidden mb-5">
        <div
          className="h-full bg-[#1D4ED8] transition-all duration-200"
          style={{ width: `${((qIndex + 1) / roundQueue.length) * 100}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-medium text-[#6B7280]">
            {answerWith === 'term' ? 'Definition' : 'Term'} ·{' '}
            {currentQuestion.type === 'mc' ? 'Choose the match' : 'Type your answer'}
          </span>
          <button
            type="button"
            onClick={() =>
              speakText(
                currentQuestion.prompt,
                answerWith === 'term' ? set.defLang : set.termLang
              )
            }
            aria-label="Read prompt aloud"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        <p className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] leading-snug mb-8">
          {currentQuestion.prompt}
        </p>

        {currentQuestion.type === 'mc' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isCorrectOption = opt === currentQuestion.answer;

              let btnStyle =
                'border-[#E2E6EC] bg-white hover:border-[#1D4ED8] hover:bg-[#F8FAFF] text-[#111827]';
              if (feedback) {
                if (isCorrectOption) {
                  btnStyle = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                } else if (isSelected && !feedback.correct) {
                  btnStyle = 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]';
                } else {
                  btnStyle = 'border-[#E2E6EC] bg-[#F9FAFB] text-[#9CA3AF]';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => submitMultipleChoice(opt)}
                  className={`text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors flex items-start gap-3 ${btnStyle}`}
                >
                  <span className="font-mono text-xs text-[#6B7280] mt-0.5 shrink-0">
                    {idx + 1}
                  </span>
                  <span className="flex-1 break-words">{opt}</span>
                  {feedback && isCorrectOption && (
                    <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  )}
                  {feedback && isSelected && !feedback.correct && (
                    <X className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <form onSubmit={submitWritten} className="space-y-3">
            <input
              ref={inputRef}
              type="text"
              value={typedInput}
              disabled={Boolean(feedback)}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={`Type the ${answerWith}...`}
              className="w-full px-4 py-3 text-base bg-[#F9FAFB] border border-[#E2E6EC] rounded-xl text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
            {!feedback && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFeedback({ correct: false, userAnswer: '(Skipped)' });
                    onUpdateCardProgress(currentQuestion.card.id, false);
                  }}
                  className="text-sm font-medium text-[#6B7280] hover:text-[#111827]"
                >
                  Don&apos;t know
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
                >
                  Answer
                </button>
              </div>
            )}
          </form>
        )}

        {/* Instant Feedback Strip */}
        {feedback && (
          <div className="mt-6 pt-5 border-t border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              {feedback.correct ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-[#059669]">
                  <Check className="w-4 h-4" />
                  <span>Correct</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
                    <X className="w-4 h-4" />
                    <span>Not quite — you answered: {feedback.userAnswer}</span>
                  </div>
                  <p className="text-sm text-[#111827]">
                    Correct answer: <span className="font-semibold">{currentQuestion.answer}</span>
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!feedback.correct && (
                <button
                  type="button"
                  onClick={handleOverrideCorrect}
                  className="text-xs font-medium text-[#4B5563] hover:text-[#111827] underline"
                >
                  Override: I was right
                </button>
              )}
              <button
                type="button"
                onClick={handleContinue}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#111827] hover:bg-[#1F2937] rounded-lg transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
