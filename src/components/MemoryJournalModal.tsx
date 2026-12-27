import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { LetterContent } from '../data/dialogue';
import {
  JOURNAL_CATALOG,
  JOURNAL_TABS,
  JournalTabId,
} from '../data/journal';

interface MemoryJournalModalProps {
  earnedEntryIds: string[];
  onClose: () => void;
}

export function MemoryJournalModal({
  earnedEntryIds,
  onClose,
}: MemoryJournalModalProps) {
  const [activeTab, setActiveTab] = useState<JournalTabId>('letters');
  const [openLetter, setOpenLetter] = useState<LetterContent | null>(null);

  const earnedSet = new Set(earnedEntryIds);
  const tabEntries = JOURNAL_CATALOG.filter(
    (entry) => entry.tab === activeTab && earnedSet.has(entry.id)
  );

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#081224]/68 px-3 py-4 backdrop-blur-sm sm:px-6"
    >
      {/* Elegant deep-blue storybook cover */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-[#8fb6df]/40 bg-gradient-to-br from-[#182d52] via-[#122443] to-[#0d1b35] p-2.5 sm:p-4 shadow-[0_28px_72px_rgba(4,10,24,0.68)] animate-fade-rise"
      >
        {/* Inner warm cream parchment pages */}
        <div className="parchment-sheet relative flex max-h-[calc(88vh-2rem)] flex-col overflow-hidden rounded-xl px-5 py-5 sm:px-8 sm:py-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-[#3c6291]" />
              <div>
                <h2 className="font-serif-story text-2xl sm:text-3xl font-medium text-[#22324d]">
                  Memory Journal
                </h2>
                <p className="font-ui text-xs text-[#65758f]">
                  Quiet keepsakes gathered along the way
                </p>
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onClose}
              aria-label="Close journal"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#9e8d74]/40 text-[#3c4d69] transition-colors hover:bg-[#e7dbc5]/70 cursor-pointer"
            >
              <X className="pointer-events-none h-4 w-4" />
            </button>
          </div>

          {/* Four interactive tabs */}
          <nav
            aria-label="Journal sections"
            className="mt-4 flex gap-1.5 overflow-x-auto border-b border-[#cbbba2]/60 pb-2.5"
          >
            {JOURNAL_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setOpenLetter(null);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-ui transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#264270] text-[#f2f7ff] font-medium'
                      : 'text-[#475975] hover:bg-[#e6dac3]/75'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Scrollable parchment page body */}
          <div className="mt-4 flex-1 overflow-y-auto pr-1">
            {openLetter ? (
              <div className="mx-auto max-w-xl py-2">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setOpenLetter(null)}
                  className="mb-4 font-ui text-xs text-[#3b608e] underline underline-offset-4 cursor-pointer"
                >
                  Back to Little Letters
                </button>
                <div className="font-handwritten space-y-4 text-2xl leading-[1.35] text-[#26344d]">
                  <p>{openLetter.salutation}</p>
                  {openLetter.paragraphs.map((p, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === openLetter.paragraphs.length - 1
                          ? 'text-[18px] text-[#667387]'
                          : ''
                      }
                    >
                      {p}
                    </p>
                  ))}
                  <div className="pt-2 text-right">
                    <p className="text-xl text-[#4a5a75]">{openLetter.closing}</p>
                    <p className="text-2xl text-[#2b3f63]">{openLetter.signature}</p>
                  </div>
                </div>
              </div>
            ) : activeTab === 'wishes' && tabEntries.length === 0 ? (
              <div className="flex min-h-[200px] flex-col items-center justify-center px-4 text-center">
                <p className="font-serif-story text-xl italic text-[#3a4d6b]">
                  No wish stars gathered just yet.
                </p>
                <p className="font-ui mt-2 max-w-sm text-xs leading-relaxed text-[#64748e]">
                  Visit Starlight Hill and tap the glowing stars above the ridge to keep their phrases here.
                </p>
              </div>
            ) : tabEntries.length === 0 ? (
              <div className="flex min-h-[200px] flex-col items-center justify-center px-4 text-center">
                <p className="font-serif-story text-xl italic text-[#3a4d6b]">
                  Nothing tucked onto this page just yet.
                </p>
                <p className="font-ui mt-2 text-xs text-[#64748e]">
                  Wander slowly — moments appear here as you find them.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {tabEntries.map((entry) => (
                  <article
                    key={entry.id}
                    className="flex flex-col justify-between border-b border-[#cbbba2]/55 pb-4"
                  >
                    <div>
                      <p className="font-ui text-[11px] text-[#6a7a93]">
                        {entry.subtitle}
                      </p>
                      <h3 className="font-serif-story mt-0.5 text-xl font-medium text-[#22324d]">
                        {entry.title}
                      </h3>
                      {entry.wish && (
                        <div className="mt-2 rounded-lg border border-[#b9cae0]/45 bg-[#f4efe4]/85 px-3 py-2">
                          <p className="font-serif-story text-xl text-[#1e355c]">
                            {entry.wish.zh}
                          </p>
                          <p className="font-ui text-[11px] text-[#557399]">
                            {entry.wish.pinyin}
                          </p>
                          <p className="font-serif-story mt-0.5 text-sm italic text-[#3b4f6e]">
                            {entry.wish.en}
                          </p>
                        </div>
                      )}
                      <p className="font-ui mt-1.5 text-xs leading-relaxed text-[#485a77]">
                        {entry.body}
                      </p>
                    </div>
                    {entry.letter && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setOpenLetter(entry.letter ?? null)}
                        className="mt-3 self-start font-ui text-xs font-medium text-[#2c5385] underline underline-offset-4 hover:text-[#1c3960] cursor-pointer"
                      >
                        Read letter
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
