import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { StudySet } from '../../types/vocab';
import { shuffleArray } from '../../utils/storage';

interface MatchModeProps {
  set: StudySet;
  onRecordBestTime: (seconds: number) => void;
}

interface MatchTile {
  uid: string;
  cardId: string;
  side: 'term' | 'definition';
  text: string;
}

export const MatchMode: React.FC<MatchModeProps> = ({ set, onRecordBestTime }) => {
  const [tiles, setTiles] = useState<MatchTile[]>([]);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [mismatchPair, setMismatchPair] = useState<[string, string] | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [finishedTime, setFinishedTime] = useState<number | null>(null);
  const [penaltyMs, setPenaltyMs] = useState(0);

  const startNewGame = useCallback(() => {
    const pairCount = Math.min(6, set.cards.length);
    const chosen = shuffleArray(set.cards).slice(0, pairCount);
    const created: MatchTile[] = [];
    for (const card of chosen) {
      created.push({
        uid: `term-${card.id}`,
        cardId: card.id,
        side: 'term',
        text: card.term,
      });
      created.push({
        uid: `def-${card.id}`,
        cardId: card.id,
        side: 'definition',
        text: card.definition,
      });
    }
    setTiles(shuffleArray(created));
    setMatchedIds(new Set());
    setSelectedUid(null);
    setMismatchPair(null);
    setElapsedMs(0);
    setPenaltyMs(0);
    setFinishedTime(null);
    setRunning(true);
  }, [set.cards]);

  useEffect(() => {
    startNewGame();
  }, [set.id, startNewGame]);

  useEffect(() => {
    if (!running) return;
    const start = performance.now() - elapsedMs;
    const interval = window.setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 100);
    return () => window.clearInterval(interval);
  }, [running]);

  const handleTileClick = (tile: MatchTile) => {
    if (!running || matchedIds.has(tile.cardId) || mismatchPair) return;
    if (selectedUid === tile.uid) {
      setSelectedUid(null);
      return;
    }

    if (!selectedUid) {
      setSelectedUid(tile.uid);
      return;
    }

    const firstTile = tiles.find((t) => t.uid === selectedUid);
    if (!firstTile) return;

    if (firstTile.cardId === tile.cardId && firstTile.side !== tile.side) {
      const nextMatched = new Set(matchedIds);
      nextMatched.add(tile.cardId);
      setMatchedIds(nextMatched);
      setSelectedUid(null);

      const totalPairs = tiles.length / 2;
      if (nextMatched.size === totalPairs) {
        const finalSec = Number(((elapsedMs + penaltyMs) / 1000).toFixed(1));
        setRunning(false);
        setFinishedTime(finalSec);
        onRecordBestTime(finalSec);
      }
    } else {
      // Mismatch: 1s penalty and visual shake
      setMismatchPair([firstTile.uid, tile.uid]);
      setPenaltyMs((p) => p + 1000);
      setSelectedUid(null);
      window.setTimeout(() => {
        setMismatchPair(null);
      }, 420);
    }
  };

  if (set.cards.length < 2) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center max-w-xl mx-auto">
        <p className="font-display text-lg font-semibold text-[#111827]">
          Add at least 2 cards to play Match
        </p>
      </div>
    );
  }

  const displaySeconds = ((elapsedMs + penaltyMs) / 1000).toFixed(1);

  if (finishedTime !== null) {
    const isNewBest =
      set.bestMatchSeconds === undefined || finishedTime <= set.bestMatchSeconds;

    return (
      <div className="bg-white border border-[#E2E6EC] rounded-2xl p-8 sm:p-10 max-w-lg mx-auto text-center">
        <Trophy className="w-9 h-9 text-[#D97706] mx-auto mb-3" aria-hidden="true" />
        <p className="text-xs font-medium text-[#059669]">Board cleared</p>
        <h2 className="font-display text-4xl font-semibold text-[#111827] tabular-nums mt-1">
          {finishedTime.toFixed(1)}s
        </h2>
        <p className="text-sm text-[#4B5563] mt-2 tabular-nums">
          {isNewBest
            ? 'New personal best for this set!'
            : `Personal best: ${set.bestMatchSeconds?.toFixed(1)}s`}
        </p>

        <button
          type="button"
          onClick={startNewGame}
          className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl inline-flex items-center gap-2 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          Play Again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-4 text-sm tabular-nums">
          <span className="font-mono text-lg font-semibold text-[#111827]">
            {displaySeconds}s
          </span>
          {set.bestMatchSeconds !== undefined && (
            <span className="text-xs text-[#6B7280]">
              Best: {set.bestMatchSeconds.toFixed(1)}s
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={startNewGame}
          className="px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827] bg-white border border-[#E2E6EC] rounded-lg inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restart
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {tiles.map((tile) => {
          const isMatched = matchedIds.has(tile.cardId);
          const isSelected = selectedUid === tile.uid;
          const isMismatched =
            mismatchPair !== null &&
            (mismatchPair[0] === tile.uid || mismatchPair[1] === tile.uid);

          return (
            <button
              key={tile.uid}
              type="button"
              disabled={isMatched}
              onClick={() => handleTileClick(tile)}
              className={`min-h-[112px] p-4 rounded-xl border text-sm leading-snug font-medium flex items-center justify-center text-center transition-all duration-150 ${
                isMatched
                  ? 'opacity-0 pointer-events-none scale-95 border-transparent'
                  : isMismatched
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] animate-shake'
                    : isSelected
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] ring-2 ring-[#1D4ED8]/20'
                      : 'border-[#E2E6EC] bg-white text-[#111827] hover:border-[#94A3B8]'
              }`}
            >
              <span className="line-clamp-4 break-words">{tile.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
