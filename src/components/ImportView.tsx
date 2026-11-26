import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, FileUp } from 'lucide-react';
import { StudySet } from '../types/vocab';
import { createId, parseBulkImport } from '../utils/storage';

interface ImportViewProps {
  onImportSet: (set: StudySet) => void;
  onCancel: () => void;
}

export const ImportView: React.FC<ImportViewProps> = ({ onImportSet, onCancel }) => {
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [termDelim, setTermDelim] = useState<
    'auto' | 'tab' | 'dash' | 'colon' | 'comma' | 'custom'
  >('auto');
  const [customDelim, setCustomDelim] = useState(' - ');
  const [cardDelim, setCardDelim] = useState<'newline' | 'semicolon' | 'double-newline'>(
    'newline'
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  const previewCards = useMemo(
    () => parseBulkImport(rawText, termDelim, customDelim, cardDelim),
    [rawText, termDelim, customDelim, cardDelim]
  );

  const handleCreateFromPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewCards.length === 0) return;

    const now = Date.now();
    onImportSet({
      id: createId('imported'),
      title: title.trim() || `Imported Word List (${previewCards.length} terms)`,
      description: 'Created from pasted word list.',
      termLang: 'en-US',
      defLang: 'en-US',
      cards: previewCards.map((c) => ({
        id: createId('card'),
        term: c.term,
        definition: c.definition,
        streak: 0,
        status: 'unseen',
      })),
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(content);
          if (parsed && typeof parsed.title === 'string' && Array.isArray(parsed.cards)) {
            const now = Date.now();
            onImportSet({
              id: createId('json'),
              title: parsed.title,
              description: parsed.description ?? '',
              termLang: parsed.termLang ?? 'en-US',
              defLang: parsed.defLang ?? 'en-US',
              cards: parsed.cards
                .filter((c: { term?: string; definition?: string }) => c.term && c.definition)
                .map((c: { term: string; definition: string; example?: string }) => ({
                  id: createId('card'),
                  term: String(c.term).trim(),
                  definition: String(c.definition).trim(),
                  example: c.example ? String(c.example).trim() : undefined,
                  streak: 0,
                  status: 'unseen',
                })),
              createdAt: now,
              updatedAt: now,
            });
            return;
          }
          setJsonError('That JSON file does not match an IVOCAB study set.');
        } catch {
          setJsonError('Could not read that JSON file.');
        }
      } else {
        // Plain .txt or .csv from Notepad
        setRawText(content);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.(txt|csv|tsv)$/i, ''));
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="pb-6 border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Library
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827]">
            Paste from Notepad or Import File
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            Copy any word list from Notepad, Word, Google Docs, or Quizlet and paste it below—even
            thousands of words at once.
          </p>
        </div>

        <label className="px-4 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-2 cursor-pointer shrink-0">
          <FileUp className="w-4 h-4" />
          Upload .txt / .csv / .json
          <input
            type="file"
            accept=".txt,.csv,.tsv,.json"
            onChange={handleFileUpload}
            className="sr-only"
          />
        </label>
      </div>

      {jsonError && (
        <div className="mt-4 px-4 py-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
          {jsonError}
        </div>
      )}

      <form onSubmit={handleCreateFromPaste} className="mt-6 space-y-5">
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <label htmlFor="import-title" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              New set title
            </label>
            <input
              id="import-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., My Notepad Word List"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="import-textarea" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              Paste your word list
            </label>
            <textarea
              id="import-textarea"
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Paste directly from Notepad, e.g.:\nephemeral - lasting for a very short time\nubiquitous: found everywhere\npragmatic = sensible and realistic\nlucid\tclear and easy to understand`}
              className="w-full p-4 text-sm font-mono bg-[#F9FAFB] border border-[#E2E6EC] rounded-xl focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          {/* Delimiter Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="term-sep" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Between word and definition
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="term-sep"
                  value={termDelim}
                  onChange={(e) =>
                    setTermDelim(
                      e.target.value as 'auto' | 'tab' | 'dash' | 'colon' | 'comma' | 'custom'
                    )
                  }
                  className="flex-1 px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="auto">Auto-detect (dash, colon, tab, equals, comma)</option>
                  <option value="dash">Dash ( - )</option>
                  <option value="colon">Colon ( : )</option>
                  <option value="tab">Tab</option>
                  <option value="comma">Comma ( , )</option>
                  <option value="custom">Custom</option>
                </select>
                {termDelim === 'custom' && (
                  <input
                    type="text"
                    value={customDelim}
                    onChange={(e) => setCustomDelim(e.target.value)}
                    aria-label="Custom separator"
                    className="w-20 px-2.5 py-2 text-sm font-mono bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg"
                  />
                )}
              </div>
            </div>

            <div>
              <label htmlFor="card-sep" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Between cards
              </label>
              <select
                id="card-sep"
                value={cardDelim}
                onChange={(e) =>
                  setCardDelim(e.target.value as 'newline' | 'semicolon' | 'double-newline')
                }
                className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="newline">New line</option>
                <option value="semicolon">Semicolon ( ; )</option>
                <option value="double-newline">Blank line</option>
              </select>
            </div>
          </div>
        </div>

        {/* Live Preview */}
        <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">
                Preview ({previewCards.length} flashcards ready)
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                {previewCards.length > 50
                  ? 'Showing first 50 cards in preview; all cards will be saved.'
                  : 'Verify your terms and definitions look right before creating the set.'}
              </p>
            </div>

            <button
              type="submit"
              disabled={previewCards.length === 0}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              Create Flashcard Set
            </button>
          </div>

          {previewCards.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#6B7280]">
              Paste a list above to preview your flashcards immediately.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F3F5] border-t border-[#E2E6EC] max-h-80 overflow-y-auto">
              {previewCards.slice(0, 50).map((item, i) => (
                <div key={i} className="py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <span className="font-semibold text-[#111827] break-words">{item.term}</span>
                  <span className="text-[#4B5563] break-words">{item.definition}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </form>
    </main>
  );
};
