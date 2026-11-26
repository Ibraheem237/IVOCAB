import { useEffect, useMemo, useState } from 'react';
import { DeckWorkspace } from './components/DeckWorkspace';
import { Header } from './components/Header';
import { ImportView } from './components/ImportView';
import { LibraryView } from './components/LibraryView';
import { SetEditor } from './components/SetEditor';
import { ShareModal } from './components/ShareModal';
import { AppView, SavedStory, StudyMode, StudySet } from './types/vocab';
import {
  decodeDeckFromShareParam,
  loadSets,
  loadSetsAsync,
  saveSets,
} from './utils/storage';

export default function App() {
  const [sets, setSets] = useState<StudySet[]>(() => loadSets());
  const [view, setView] = useState<AppView>('library');
  const [activeSetId, setActiveSetId] = useState<string | null>(() => {
    const initial = loadSets();
    return initial[0]?.id ?? null;
  });
  const [activeMode, setActiveMode] = useState<StudyMode>('flashcards');
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [sharingSet, setSharingSet] = useState<StudySet | null>(null);
  const [sharedPreview, setSharedPreview] = useState<StudySet | null>(null);

  // Hydrate from IndexedDB if user has large (thousands of flashcards) library
  useEffect(() => {
    let mounted = true;
    loadSetsAsync().then((idbSets) => {
      if (!mounted) return;
      if (idbSets.length > 0) {
        setSets(idbSets);
        setActiveSetId((prev) => prev ?? idbSets[0]?.id ?? null);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Check if user arrived via a shared ?deck=... link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const deckParam = params.get('deck');
    if (deckParam) {
      const decoded = decodeDeckFromShareParam(deckParam);
      if (decoded) {
        setSharedPreview(decoded);
      }
    }
  }, []);

  const persistSets = (updater: (prev: StudySet[]) => StudySet[]) => {
    setSets((prev) => {
      const next = updater(prev);
      saveSets(next);
      return next;
    });
  };

  const activeSet = useMemo(
    () => sets.find((s) => s.id === activeSetId) ?? null,
    [sets, activeSetId]
  );

  const editingSet = useMemo(
    () => (editingSetId ? sets.find((s) => s.id === editingSetId) ?? null : null),
    [sets, editingSetId]
  );

  const handleOpenDeck = (setId: string, mode: StudyMode = 'flashcards') => {
    setActiveSetId(setId);
    setActiveMode(mode);
    setView('deck');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateNew = () => {
    setEditingSetId(null);
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditDeck = (setId: string) => {
    setEditingSetId(setId);
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSet = (saved: StudySet) => {
    persistSets((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      if (exists) {
        return prev.map((s) => (s.id === saved.id ? saved : s));
      }
      return [saved, ...prev];
    });
    setActiveSetId(saved.id);
    setActiveMode('flashcards');
    setView('deck');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteDeck = (setId: string) => {
    persistSets((prev) => prev.filter((s) => s.id !== setId));
    if (activeSetId === setId) {
      setActiveSetId(null);
      if (view === 'deck') setView('library');
    }
  };

  const handleDeleteCard = (cardId: string) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) =>
        s.id !== activeSetId
          ? s
          : {
              ...s,
              updatedAt: Date.now(),
              cards: s.cards.filter((c) => c.id !== cardId),
            }
      )
    );
  };

  const handleToggleStar = (cardId: string) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) =>
        s.id !== activeSetId
          ? s
          : {
              ...s,
              cards: s.cards.map((c) =>
                c.id === cardId ? { ...c, starred: !c.starred } : c
              ),
            }
      )
    );
  };

  const handleUpdateCardProgress = (cardId: string, known: boolean) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) => {
        if (s.id !== activeSetId) return s;
        return {
          ...s,
          updatedAt: Date.now(),
          cards: s.cards.map((c) => {
            if (c.id !== cardId) return c;
            const nextStreak = known ? c.streak + 1 : 0;
            const nextStatus =
              nextStreak >= 2 ? 'mastered' : known ? 'learning' : 'learning';
            return { ...c, streak: nextStreak, status: nextStatus };
          }),
        };
      })
    );
  };

  const handleResetSetProgress = () => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) =>
        s.id !== activeSetId
          ? s
          : {
              ...s,
              cards: s.cards.map((c) => ({ ...c, streak: 0, status: 'unseen' })),
            }
      )
    );
  };

  const handleRecordMatchTime = (seconds: number) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) => {
        if (s.id !== activeSetId) return s;
        const best =
          s.bestMatchSeconds === undefined
            ? seconds
            : Math.min(s.bestMatchSeconds, seconds);
        return { ...s, bestMatchSeconds: best };
      })
    );
  };

  const handleSaveStory = (story: SavedStory) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) =>
        s.id !== activeSetId
          ? s
          : { ...s, stories: [story, ...(s.stories ?? [])] }
      )
    );
  };

  const handleDeleteStory = (storyId: string) => {
    if (!activeSetId) return;
    persistSets((prev) =>
      prev.map((s) =>
        s.id !== activeSetId
          ? s
          : {
              ...s,
              stories: (s.stories ?? []).filter((st) => st.id !== storyId),
            }
      )
    );
  };

  const handleAcceptShared = () => {
    if (!sharedPreview) return;
    persistSets((prev) => [sharedPreview, ...prev]);
    setActiveSetId(sharedPreview.id);
    setActiveMode('flashcards');
    setSharedPreview(null);
    setView('deck');
    // Clean URL query param
    window.history.replaceState({}, '', window.location.pathname);
  };

  const handleDismissShared = () => {
    setSharedPreview(null);
    window.history.replaceState({}, '', window.location.pathname);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111827]">
      <Header
        currentView={view}
        hasActiveDeck={Boolean(activeSet)}
        onNavigate={(nextView) => {
          if (nextView === 'deck' && !activeSet && sets[0]) {
            setActiveSetId(sets[0].id);
          }
          setView(nextView);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onCreateNew={handleCreateNew}
      />

      <div className="flex-1">
        {view === 'library' && (
          <LibraryView
            sets={sets}
            sharedPreview={sharedPreview}
            onAcceptShared={handleAcceptShared}
            onDismissShared={handleDismissShared}
            onOpenDeck={handleOpenDeck}
            onEditDeck={handleEditDeck}
            onShareDeck={(s) => setSharingSet(s)}
            onDeleteDeck={handleDeleteDeck}
            onCreateNew={handleCreateNew}
            onOpenImport={() => setView('import')}
          />
        )}

        {view === 'deck' && activeSet && (
          <DeckWorkspace
            set={activeSet}
            activeMode={activeMode}
            onChangeMode={setActiveMode}
            onBackToLibrary={() => setView('library')}
            onEditSet={() => handleEditDeck(activeSet.id)}
            onShareSet={() => setSharingSet(activeSet)}
            onDeleteSet={() => handleDeleteDeck(activeSet.id)}
            onToggleStar={handleToggleStar}
            onDeleteCard={handleDeleteCard}
            onUpdateCardProgress={handleUpdateCardProgress}
            onResetSetProgress={handleResetSetProgress}
            onRecordMatchTime={handleRecordMatchTime}
            onSaveStory={handleSaveStory}
            onDeleteStory={handleDeleteStory}
          />
        )}

        {view === 'editor' && (
          <SetEditor
            initialSet={editingSet}
            onSave={handleSaveSet}
            onCancel={() => setView(activeSet && editingSet ? 'deck' : 'library')}
            onDelete={(id) => {
              handleDeleteDeck(id);
              setView('library');
            }}
          />
        )}

        {view === 'import' && (
          <ImportView
            onImportSet={handleSaveSet}
            onCancel={() => setView('library')}
          />
        )}
      </div>

      <footer className="border-t border-[#E2E6EC] bg-white mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280]">
          <span>IVOCAB · Free, no sign-in required · Saved locally in your browser</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setView('import')}
              className="hover:text-[#111827] transition-colors"
            >
              Paste from Notepad
            </button>
            <button
              type="button"
              onClick={handleCreateNew}
              className="hover:text-[#111827] transition-colors"
            >
              Create Study Set
            </button>
          </div>
        </div>
      </footer>

      <ShareModal set={sharingSet} onClose={() => setSharingSet(null)} />
    </div>
  );
}
