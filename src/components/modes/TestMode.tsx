import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { Flashcard, StudySet } from '../../types/vocab';
import { isWrittenAnswerMatch, shuffleArray } from '../../utils/storage';

interface TestModeProps {
  set: StudySet;
}

type TestQuestionKind = 'mc' | 'written' | 'tf';

interface TestQuestion {
  id: string;
  card: Flashcard;
  kind: TestQuestionKind;
  prompt: string;
  expectedAnswer: string;
  options?: string[];
  tfStatement?: string;
  tfIsTrue?: boolean;
}

export const TestMode: React.FC<TestModeProps> = ({ set }) => {
  const maxQ = Math.min(25, set.cards.length);
  const [questionCount, setQuestionCount] = useState(Math.min(10, set.cards.length));
  const [includeMc, setIncludeMc] = useState(true);
  const [includeWritten, setIncludeWritten] = useState(true);
  const [includeTf, setIncludeTf] = useState(true);
  const [answerWith, setAnswerWith] = useState<'term' | 'definition'>('term');

  const [questions, setQuestions] = useState<TestQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const generateTest = (subsetCards?: Flashcard[]) => {
    const source = subsetCards ?? set.cards;
    if (source.length === 0) return;

    const kinds: TestQuestionKind[] = [];
    if (includeMc && set.cards.length >= 2) kinds.push('mc');
    if (includeWritten) kinds.push('written');
    if (includeTf && set.cards.length >= 2) kinds.push('tf');
    if (kinds.length === 0) kinds.push('written');

    const count = subsetCards ? subsetCards.length : Math.min(questionCount, source.length);
    const chosen = shuffleArray(source).slice(0, count);

    const built: TestQuestion[] = chosen.map((card, idx) => {
      const kind = kinds[idx % kinds.length];
      const prompt = answerWith === 'term' ? card.definition : card.term;
      const expectedAnswer = answerWith === 'term' ? card.term : card.definition;

      if (kind === 'mc') {
        const distractors = shuffleArray(set.cards.filter((c) => c.id !== card.id))
          .slice(0, 3)
          .map((c) => (answerWith === 'term' ? c.term : c.definition));
        return {
          id: `tq-${card.id}-${idx}`,
          card,
          kind: 'mc',
          prompt,
          expectedAnswer,
          options: shuffleArray([expectedAnswer, ...distractors]),
        };
      }

      if (kind === 'tf') {
        const showTrue = Math.random() > 0.5;
        const other = shuffleArray(set.cards.filter((c) => c.id !== card.id))[0];
        const displayedPair = showTrue || !other
          ? expectedAnswer
          : answerWith === 'term'
            ? other.term
            : other.definition;

        return {
          id: `tq-${card.id}-${idx}`,
          card,
          kind: 'tf',
          prompt,
          expectedAnswer,
          tfStatement: displayedPair,
          tfIsTrue: showTrue || !other,
        };
      }

      return {
        id: `tq-${card.id}-${idx}`,
        card,
        kind: 'written',
        prompt,
        expectedAnswer,
      };
    });

    setQuestions(built);
    setAnswers({});
    setSubmitted(false);
  };

  const results = useMemo(() => {
    if (!questions || !submitted) return null;
    let correctCount = 0;
    const missedCards: Flashcard[] = [];

    const graded = questions.map((q) => {
      const userVal = answers[q.id] ?? '';
      let isCorrect = false;
      if (q.kind === 'mc') {
        isCorrect = userVal === q.expectedAnswer;
      } else if (q.kind === 'tf') {
        isCorrect =
          (q.tfIsTrue && userVal === 'true') || (!q.tfIsTrue && userVal === 'false');
      } else {
        isCorrect = isWrittenAnswerMatch(userVal, q.expectedAnswer);
      }

      if (isCorrect) {
        correctCount++;
      } else {
        missedCards.push(q.card);
      }
      return { question: q, userVal, isCorrect };
    });

    const scorePct = Math.round((correctCount / questions.length) * 100);
    return { graded, correctCount, scorePct, missedCards };
  }, [questions, submitted, answers]);

  if (set.cards.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center max-w-xl mx-auto">
        <p className="font-display text-lg font-semibold text-[#111827]">
          No cards to test yet
        </p>
      </div>
    );
  }

  // Configuration screen before starting test
  if (!questions) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-8 max-w-xl mx-auto">
        <h2 className="font-display text-2xl font-semibold text-[#111827]">
          Set up your test
        </h2>
        <p className="text-sm text-[#4B5563] mt-1">
          Choose how many questions and which formats you want to practice.
        </p>

        <div className="mt-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="test-q-count" className="text-sm font-medium text-[#111827]">
              Number of questions (max {maxQ})
            </label>
            <input
              id="test-q-count"
              type="number"
              min={1}
              max={maxQ}
              value={questionCount}
              onChange={(e) =>
                setQuestionCount(Math.max(1, Math.min(maxQ, Number(e.target.value) || 1)))
              }
              className="w-24 px-3 py-1.5 text-sm font-mono text-right bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-[#111827]">Answer with</span>
            <div className="inline-flex p-1 bg-[#EAECEF] rounded-lg">
              <button
                type="button"
                onClick={() => setAnswerWith('term')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  answerWith === 'term' ? 'bg-white text-[#111827]' : 'text-[#4B5563]'
                }`}
              >
                Term
              </button>
              <button
                type="button"
                onClick={() => setAnswerWith('definition')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  answerWith === 'definition' ? 'bg-white text-[#111827]' : 'text-[#4B5563]'
                }`}
              >
                Definition
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E6EC] space-y-2.5">
            <p className="text-xs font-medium text-[#6B7280]">Question types</p>
            <label className="flex items-center justify-between py-1 text-sm text-[#111827] cursor-pointer">
              <span>Multiple choice</span>
              <input
                type="checkbox"
                checked={includeMc}
                onChange={(e) => setIncludeMc(e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
            </label>
            <label className="flex items-center justify-between py-1 text-sm text-[#111827] cursor-pointer">
              <span>Written answer</span>
              <input
                type="checkbox"
                checked={includeWritten}
                onChange={(e) => setIncludeWritten(e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
            </label>
            <label className="flex items-center justify-between py-1 text-sm text-[#111827] cursor-pointer">
              <span>True / False</span>
              <input
                type="checkbox"
                checked={includeTf}
                onChange={(e) => setIncludeTf(e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={() => generateTest()}
          className="mt-7 w-full py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors"
        >
          Start Test
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Results Banner */}
      {results && (
        <div className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#6B7280]">Test results</p>
            <h2 className="font-display text-3xl font-semibold text-[#111827] tabular-nums mt-0.5">
              {results.scorePct}% ({results.correctCount}/{questions.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {results.missedCards.length > 0 && (
              <button
                type="button"
                onClick={() => generateTest(results.missedCards)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
              >
                Retake {results.missedCards.length} Missed
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuestions(null)}
              className="px-4 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              New Test
            </button>
          </div>
        </div>
      )}

      {/* Question List */}
      {questions.map((q, idx) => {
        const gradedItem = results?.graded[idx];
        const currentVal = answers[q.id] ?? '';

        return (
          <article
            key={q.id}
            className="bg-white border border-[#E2E6EC] rounded-xl p-6"
          >
            <div className="flex items-center justify-between text-xs text-[#6B7280] mb-3 tabular-nums">
              <span>
                {idx + 1} of {questions.length} ·{' '}
                {q.kind === 'mc'
                  ? 'Multiple choice'
                  : q.kind === 'tf'
                    ? 'True or false'
                    : 'Written'}
              </span>
              {gradedItem && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    gradedItem.isCorrect ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {gradedItem.isCorrect ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Correct
                    </>
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5" /> Incorrect
                    </>
                  )}
                </span>
              )}
            </div>

            <p className="font-display text-lg font-semibold text-[#111827] mb-4">
              {q.prompt}
            </p>

            {q.kind === 'tf' && (
              <div className="mb-4 p-3.5 bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg text-sm text-[#111827]">
                <span className="text-xs text-[#6B7280] block mb-0.5">Matched with:</span>
                {q.tfStatement}
              </div>
            )}

            {q.kind === 'mc' && q.options && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt) => {
                  const selected = currentVal === opt;
                  let style =
                    'border-[#E2E6EC] bg-white hover:border-[#1D4ED8] text-[#111827]';
                  if (submitted) {
                    if (opt === q.expectedAnswer) {
                      style = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                    } else if (selected) {
                      style = 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]';
                    }
                  } else if (selected) {
                    style = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      className={`text-left px-3.5 py-2.5 rounded-lg border text-sm font-medium transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {q.kind === 'tf' && (
              <div className="grid grid-cols-2 gap-3">
                {(['true', 'false'] as const).map((val) => {
                  const selected = currentVal === val;
                  const isExpected = (val === 'true') === q.tfIsTrue;
                  let style =
                    'border-[#E2E6EC] bg-white hover:border-[#1D4ED8] text-[#111827]';
                  if (submitted) {
                    if (isExpected) {
                      style = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                    } else if (selected) {
                      style = 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]';
                    }
                  } else if (selected) {
                    style = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]';
                  }

                  return (
                    <button
                      key={val}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                      className={`py-2.5 rounded-lg border text-sm font-semibold capitalize transition-colors ${style}`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            )}

            {q.kind === 'written' && (
              <div>
                <input
                  type="text"
                  disabled={submitted}
                  value={currentVal}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder={`Type the ${answerWith}...`}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                />
              </div>
            )}

            {gradedItem && !gradedItem.isCorrect && (
              <p className="mt-3 text-sm text-[#111827]">
                Correct answer: <span className="font-semibold text-[#059669]">{q.expectedAnswer}</span>
              </p>
            )}
          </article>
        );
      })}

      {!submitted && (
        <div className="pt-2 pb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setQuestions(null)}
            className="px-4 py-2.5 text-sm font-medium text-[#4B5563] hover:text-[#111827]"
          >
            Back to options
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmitted(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors"
          >
            Check Answers
          </button>
        </div>
      )}
    </div>
  );
};
