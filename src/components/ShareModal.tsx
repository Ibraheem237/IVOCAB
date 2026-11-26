import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Link2, X } from 'lucide-react';
import { StudySet } from '../types/vocab';
import { encodeDeckToShareParam } from '../utils/storage';

interface ShareModalProps {
  set: StudySet | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ set, onClose }) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const shareUrl = useMemo(() => {
    if (!set || typeof window === 'undefined') return '';
    const encoded = encodeDeckToShareParam(set);
    const url = new URL(window.location.href);
    url.search = `?deck=${encoded}`;
    url.hash = '';
    return url.toString();
  }, [set]);

  if (!set) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleCopyPlainText = async () => {
    const text = set.cards.map((c) => `${c.term}\t${c.definition}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(set, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${set.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'ivocab-set'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="bg-white border border-[#E2E6EC] rounded-xl w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="share-modal-title" className="font-display text-xl font-semibold text-[#111827]">
              Share &ldquo;{set.title}&rdquo;
            </h2>
            <p className="text-sm text-[#4B5563] mt-1">
              Anyone with this link can open and study these {set.cards.length} terms immediately—no
              account needed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5">
          <label htmlFor="share-link-input" className="block text-xs font-medium text-[#4B5563] mb-1.5">
            Direct study link
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="share-link-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCopyPlainText}
            className="px-3.5 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-2 transition-colors"
          >
            {copiedText ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
            {copiedText ? 'Copied text' : 'Copy as Tab-Separated Text'}
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="px-3.5 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>
      </div>
    </div>
  );
};
