import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  RotateCcw,
  Shuffle,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { Flashcard, StudySet } from '../../types/vocab';
import { shuffleArray, speakText } from '../../utils/storage';

interface FlashcardsModeProps {
  set: StudySet;
  onToggleStar: (cardId: string) => void;
  onUpdateCardProgress: (cardId: string, known: boolean) => void;
}

export const FlashcardsMode: React.FC<FlashcardsModeProps> = ({
  set,
  onToggleStar,
  onUpdateCardProgress,
}) => {
  const [starredOnly, setStarredOnly] = useState(false);
  const [answerWith, setAnswerWith] = useState<'definition' | 'term'>('definition');
  const [trackProgress, setTrackProgress] = useState(true);
  const [isShuffled, setIsShuffled] = useState(false);

  const [orderIds, setOrderIds] = useState<string[]>(() => set.cards.map((c) => c.id));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Round summary tracking
  const [roundResults, setRoundResults] = useState<Record<string, 'known' | 'learning'>>({});
  const [roundDone, setRoundDone] = useState(false);
  const [reviewSubsetIds, setReviewSubsetIds] = useState<string[] | null>(null);

  const cardMap = useMemo(() => {
    const map = new Map<string, Flashcard>();
    for (const c of set.cards) map.set(c.id, c);
    return map;
  }, [set.cards]);

  // Sync deck cards if edited or filter changed
  useEffect(() => {
    const base = set.cards
      .filter((c) => (!starredOnly || c.starred) && (!reviewSubsetIds || reviewSubsetIds.includes(c.id)))
      .map((c) => c.id);

    setOrderIds(isShuffled ? shuffleArray(base) : base);
    setIndex(0);
    setFlipped(false);
    setRoundDone(false);
  }, [set.id, set.cards.length, starredOnly, isShuffled, reviewSubsetIds]);

  const activeCards = useMemo(
    () => orderIds.map((id) => cardMap.get(id)).filter((c): c is Flashcard => Boolean(c)),
    [orderIds, cardMap]
  );

  const currentCard = activeCards[index] ?? null;

  const goNext = useCallback(() => {
    if (activeCards.length === 0) return;
    if (index + 1 >= activeCards.length) {
      if (trackProgress) {
        setRoundDone(true);
      } else {
        setIndex(0);
        setFlipped(false);
      }
      return;
    }
    setFlipped(false);
    setIndex((i) => i + 1);
  }, [activeCards.length, index, trackProgress]);

  const goPrev = useCallback(() => {
    if (activeCards.length === 0) return;
    setFlipped(false);
    setIndex((i) => (i > 0 ? i - 1 : activeCards.length - 1));
  }, [activeCards.length]);

  const handleGrade = useCallback(
    (known: boolean) => {
      if (!currentCard) return;
      onUpdateCardProgress(currentCard.id, known);
      setRoundResults((prev) => ({
        ...prev,
        [currentCard.id]: known ? 'known' : 'learning',
      }));
      goNext();
    },
    [currentCard, goNext, onUpdateCardProgress]
  );

  const handleFlip = useCallback(() => {
    setFlipped((f) => !f);
  }, []);

  const handleSpeakCurrent = useCallback(() => {
    if (!currentCard) return;
    const showingFront = !flipped;
    const isTermSide =
      (showingFront && answerWith === 'definition') ||
      (!showingFront && answerWith === 'term');
    speakText(
      isTermSide ? currentCard.term : currentCard.definition,
      isTermSide ? set.termLang : set.defLang
    );
  }, [currentCard, flipped, answerWith, set.termLang, set.defLang]);

  // Keyboard shortcuts just like Quizlet
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (roundDone || !currentCard) return;

      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (trackProgress) {
          handleGrade(true);
        } else {
          goNext();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (trackProgress) {
          handleGrade(false);
        } else {
          goPrev();
        }
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        onToggleStar(currentCard.id);
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleSpeakCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    roundDone,
    currentCard,
    trackProgress,
    handleFlip,
    handleGrade,
    goNext,
    goPrev,
    onToggleStar,
    handleSpeakCurrent,
  ]);

  const restartRound = (onlyStillLearning = false) => {
    if (onlyStillLearning) {
      const missed = activeCards
        .filter((c) => roundResults[c.id] === 'learning')
        .map((c) => c.id);
      setReviewSubsetIds(missed.length > 0 ? missed : null);
    } else {
      setReviewSubsetIds(null);
    }
    setRoundResults({});
    setRoundDone(false);
    setIndex(0);
    setFlipped(false);
  };

  if (activeCards.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center">
        <p className="font-display text-lg font-semibold text-[#111827]">
          {starredOnly ? 'No starred cards in this set' : 'This set has no cards yet'}
        </p>
        <p className="text-sm text-[#4B5563] mt-1">
          {starredOnly
            ? 'Star specific words from the list below to focus on them here.'
            : 'Add terms in the set editor to start studying.'}
        </p>
        {starredOnly && (
          <button
            type="button"
            onClick={() => setStarredOnly(false)}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
          >
            Show All Cards
          </button>
        )}
      </div>
    );
  }

  if (roundDone) {
    const knownCount = activeCards.filter((c) => roundResults[c.id] === 'known').length;
    const learningCount = activeCards.filter((c) => roundResults[c.id] === 'learning').length;
    const pct = Math.round((knownCount / activeCards.length) * 100);

    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto text-center">
        <p className="text-xs font-medium text-[#059669] mb-1">Round complete</p>
        <h2 className="font-display text-3xl font-semibold text-[#111827] tabular-nums">
          {pct}% known
        </h2>
        <p className="text-sm text-[#4B5563] mt-2 tabular-nums">
          {knownCount} Know · {learningCount} Still learning · {activeCards.length} total cards
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {learningCount > 0 && (
            <button
              type="button"
              onClick={() => restartRound(true)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              Review {learningCount} Still Learning
            </button>
          )}
          <button
            type="button"
            onClick={() => restartRound(false)}
            className="px-5 py-2.5 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Study All {set.cards.length} Cards
          </button>
        </div>
      </div>
    );
  }

  const frontText = answerWith === 'definition' ? currentCard.term : currentCard.definition;
  const backText = answerWith === 'definition' ? currentCard.definition : currentCard.term;
  const frontLabel = answerWith === 'definition' ? 'Term' : 'Definition';
  const backLabel = answerWith === 'definition' ? 'Definition' : 'Term';

  const knownInRound = Object.values(roundResults).filter((v) => v === 'known').length;
  const learningInRound = Object.values(roundResults).filter((v) => v === 'learning').length;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Top Progress & Stats Bar */}
      <div className="flex items-center justify-between gap-4 mb-3 text-sm text-[#4B5563] tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[#111827]">
            {index + 1} / {activeCards.length}
          </span>
          {reviewSubsetIds && (
            <button
              type="button"
              onClick={() => restartRound(false)}
              className="text-xs text-[#1D4ED8] hover:underline"
            >
              Reviewing missed · Show all
            </button>
          )}
        </div>
        {trackProgress && (
          <div className="flex items-center gap-4 text-xs">
            <span className="text-[#D97706] font-medium">Still learning: {learningInRound}</span>
            <span className="text-[#059669] font-medium">Know: {knownInRound}</span>
          </div>
        )}
      </div>

      {/* Slim Progress Track */}
      <div className="h-1 w-full bg-[#E2E6EC] rounded-full overflow-hidden mb-5">
        <div
          className="h-full bg-[#1D4ED8] transition-all duration-200"
          style={{ width: `${((index + 1) / activeCards.length) * 100}%` }}
        />
      </div>

      {/* Tactile 3D Flashcard Stage */}
      <div className="perspective-1200">
        <div
          role="button"
          tabIndex={0}
          onClick={handleFlip}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleFlip();
            }
          }}
          aria-label={`Flashcard ${index + 1} of ${activeCards.length}. Press Space or click to flip.`}
          className={`relative w-full min-h-[340px] sm:min-h-[390px] cursor-pointer select-none preserve-3d transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-2xl ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Front Face */}
          <div className="absolute inset-0 backface-hidden bg-white border border-[#E2E6EC] rounded-2xl shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] p-6 sm:p-10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6B7280]">{frontLabel}</span>
              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleSpeakCurrent}
                  aria-label="Listen to pronunciation"
                  title="Listen (A)"
                  className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStar(currentCard.id)}
                  aria-label={currentCard.starred ? 'Remove star' : 'Star this card'}
                  title="Star (S)"
                  className={`p-2 rounded-lg transition-colors ${
                    currentCard.starred
                      ? 'text-[#D97706] bg-[#FEF3C7]/60'
                      : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${currentCard.starred ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>

            <div className="my-auto py-4 text-center">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#111827] leading-snug break-words">
                {frontText}
              </p>
            </div>

            <div className="text-center text-xs text-[#9CA3AF]">
              Click card or press <span className="font-mono">Space</span> to flip
            </div>
          </div>

          {/* Back Face */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[#FAFBFD] border border-[#CBD5E1] rounded-2xl shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] p-6 sm:p-10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#1D4ED8]">{backLabel}</span>
              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleSpeakCurrent}
                  aria-label="Listen to pronunciation"
                  title="Listen (A)"
                  className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#EAECEF] rounded-lg transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStar(currentCard.id)}
                  aria-label={currentCard.starred ? 'Remove star' : 'Star this card'}
                  title="Star (S)"
                  className={`p-2 rounded-lg transition-colors ${
                    currentCard.starred
                      ? 'text-[#D97706] bg-[#FEF3C7]/70'
                      : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#EAECEF]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${currentCard.starred ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>

            <div className="my-auto py-4 text-center max-w-xl mx-auto">
              <p className="text-xl sm:text-2xl font-medium text-[#111827] leading-relaxed break-words">
                {backText}
              </p>
              {currentCard.example && (
                <p className="mt-4 text-sm text-[#4B5563] italic leading-relaxed">
                  &ldquo;{currentCard.example}&rdquo;
                </p>
              )}
            </div>

            <div className="text-center text-xs text-[#9CA3AF]">
              Click card or press <span className="font-mono">Space</span> to flip back
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Controls Below Card */}
      <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        {trackProgress ? (
          <div className="flex items-center gap-3 w-full sm:w-auto justify-center">
            <button
              type="button"
              onClick={() => handleGrade(false)}
              className="flex-1 sm:flex-initial px-5 py-2.5 text-sm font-semibold text-[#B45309] bg-white border border-[#F59E0B]/50 hover:bg-[#FFFBEB] rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              <X className="w-4 h-4" />
              Still learning
            </button>
            <button
              type="button"
              onClick={() => handleGrade(true)}
              className="flex-1 sm:flex-initial px-5 py-2.5 text-sm font-semibold text-[#047857] bg-white border border-[#10B981]/50 hover:bg-[#ECFDF5] rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Check className="w-4 h-4" />
              Know
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous card"
              className="px-4 py-2.5 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-xl inline-flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next card"
              className="px-4 py-2.5 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-xl inline-flex items-center gap-2 transition-colors"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Secondary Study Toolbar */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setIsShuffled((s) => !s)}
            className={`px-3 py-2 rounded-lg border inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap ${
              isShuffled
                ? 'bg-[#EFF6FF] border-[#1D4ED8]/40 text-[#1D4ED8]'
                : 'bg-white border-[#E2E6EC] text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>

          <button
            type="button"
            onClick={() =>
              setAnswerWith((prev) => (prev === 'definition' ? 'term' : 'definition'))
            }
            className="px-3 py-2 rounded-lg border bg-white border-[#E2E6EC] text-[#4B5563] hover:text-[#111827] inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Front: {answerWith === 'definition' ? 'Term' : 'Definition'}
          </button>

          <button
            type="button"
            onClick={() => setStarredOnly((s) => !s)}
            className={`px-3 py-2 rounded-lg border inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap ${
              starredOnly
                ? 'bg-[#FFFBEB] border-[#F59E0B]/50 text-[#B45309]'
                : 'bg-white border-[#E2E6EC] text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${starredOnly ? 'fill-current' : ''}`} />
            Starred only
          </button>

          <button
            type="button"
            onClick={() => setTrackProgress((t) => !t)}
            className={`px-3 py-2 rounded-lg border font-medium transition-colors whitespace-nowrap ${
              trackProgress
                ? 'bg-[#EFF6FF] border-[#1D4ED8]/40 text-[#1D4ED8]'
                : 'bg-white border-[#E2E6EC] text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            Track progress: {trackProgress ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Quiet Keyboard Guide */}
      <p className="mt-5 text-center text-xs text-[#6B7280] hidden sm:block">
        Shortcuts: <span className="font-mono">Space</span> flip ·{' '}
        <span className="font-mono">←</span> {trackProgress ? 'still learning' : 'prev'} ·{' '}
        <span className="font-mono">→</span> {trackProgress ? 'know' : 'next'} ·{' '}
        <span className="font-mono">A</span> audio · <span className="font-mono">S</span> star
      </p>
    </div>
  );
};
