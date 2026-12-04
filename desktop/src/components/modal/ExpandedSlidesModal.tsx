import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pencil, X } from 'lucide-react';

export type ExpandedSlideItem = {
  key: string;
  title: string;
  thumbnail: ReactNode;
  active?: boolean;
  onAir?: boolean;
  preview?: boolean;
  textBlocks?: { id: string; label: string; text: string }[];
  onSaveText?: (textBlocks: { id: string; text: string }[]) => void;
};

export default function ExpandedSlidesModal({
  title,
  slides,
  onSelect,
  onClose,
}: {
  title: string;
  slides: ExpandedSlideItem[];
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ id: string; label: string; text: string }[]>([]);

  useEffect(() => {
    if (editingIndex === null) return;
    const closeEditorOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setEditingIndex(null);
    };
    window.addEventListener('keydown', closeEditorOnEscape, true);
    return () => window.removeEventListener('keydown', closeEditorOnEscape, true);
  }, [editingIndex]);

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex flex-col bg-[#0a111b]/95 p-4 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="expanded-slides-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <header className="mb-4 flex shrink-0 items-center justify-between gap-4 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <h2 id="expanded-slides-title" className="truncate text-lg font-bold text-white">{title}</h2>
          <p className="mt-1 text-xs text-warm-white/55">{slides.length} slides · Quick show slides can show a selected slide immediately when this scene is already live.</p>
        </div>
        <button type="button" onClick={onClose} className="flex shrink-0 items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-warm-white/80 hover:bg-white/10 hover:text-white">
          <X size={16} /> Close <kbd className="ml-1 rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-warm-white/55">Esc</kbd>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {slides.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {slides.map((slide, index) => <article key={slide.key} className={`min-w-0 overflow-hidden rounded-xl border transition ${slide.active ? 'border-brand ring-2 ring-brand/35' : 'border-white/10 hover:border-white/35'}`}>
            <button type="button" onClick={() => onSelect(index)} aria-pressed={!!slide.active} className="group block w-full text-left">
              <div className="relative aspect-video overflow-hidden bg-black">{slide.thumbnail}
                <span className="absolute bottom-2 left-2 rounded bg-black/75 px-2 py-1 text-xs font-semibold text-white">{index + 1}</span>
                <span className="absolute right-2 top-2 flex flex-col items-end gap-1">
                  {slide.onAir && <span className="rounded bg-red-600 px-2 py-1 text-[10px] font-bold text-white">Live now</span>}
                  {slide.preview && !slide.onAir && <span className="rounded bg-sky-600 px-2 py-1 text-[10px] font-bold text-white">Ready next</span>}
                  {slide.active && !slide.onAir && !slide.preview && <span className="rounded bg-brand px-2 py-1 text-[10px] font-bold text-white">Selected</span>}
                </span>
              </div>
              <span className="block truncate bg-panel px-3 py-2 text-xs font-medium text-warm-white/85" title={slide.title}>{slide.title}</span>
            </button>
            {slide.onSaveText && <div className="border-t border-white/10 bg-panel px-3 py-2">
              <button type="button" onClick={() => { setDraft((slide.textBlocks ?? []).map((block) => ({ ...block }))); setEditingIndex(index); }} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-brand hover:bg-brand/10"><Pencil size={13} /> Edit all text</button>
            </div>}
          </article>)}
        </div> : <p className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-warm-white/55">This scene has no slides.</p>}
      </div>
      <div className="mt-3 flex shrink-0 items-center justify-between border-t border-white/10 pt-3 text-xs text-warm-white/45">
        <span>Keyboard shortcut</span><kbd className="rounded border border-white/15 bg-white/5 px-2 py-1 text-warm-white/75">Ctrl + Shift + E</kbd>
      </div>
      {editingIndex !== null && slides[editingIndex] && <div className="fixed inset-0 z-[1210] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingIndex(null); }}>
        <section className="flex max-h-[min(88vh,780px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#111c29] shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="edit-slide-text-title">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-brand">Slide {editingIndex + 1}</p>
              <h3 id="edit-slide-text-title" className="mt-1 text-lg font-semibold text-white">Edit slide text</h3>
              <p className="mt-1 text-xs text-warm-white/55">Update each text box separately. Position, style, images, and background remain unchanged.</p>
            </div>
            <button type="button" onClick={() => setEditingIndex(null)} aria-label="Close text editor" className="rounded-lg p-2 text-warm-white/55 hover:bg-white/10 hover:text-white"><X size={17} /></button>
          </header>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {draft.map((block, index) => <label key={block.id} className="block rounded-xl border border-white/10 bg-[#0b1420] p-3">
              <span className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-warm-white/80"><span>{block.label}</span><span className="text-[10px] font-normal text-warm-white/35">Text box {index + 1}</span></span>
              <textarea autoFocus={index === 0} value={block.text} onChange={(event) => setDraft((current) => current.map((item) => item.id === block.id ? { ...item, text: event.target.value } : item))} rows={Math.min(8, Math.max(3, block.text.split('\n').length + 1))} className="w-full resize-y rounded-lg border border-white/10 bg-[#111c29] px-3 py-2.5 text-sm leading-relaxed text-white outline-none transition focus:border-brand/70 focus:ring-2 focus:ring-brand/15" />
            </label>)}
            {!draft.length && <p className="rounded-xl border border-dashed border-white/15 p-5 text-sm text-warm-white/55">This slide has no editable text.</p>}
          </div>
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-5 py-3">
            <span className="text-[11px] text-warm-white/40">Changes are saved to this Studio scene.</span>
            <div className="flex gap-2"><button type="button" onClick={() => setEditingIndex(null)} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-warm-white/75 hover:bg-white/5">Cancel</button><button type="button" disabled={!draft.length} onClick={() => { slides[editingIndex].onSaveText?.(draft.map(({ id, text }) => ({ id, text }))); setEditingIndex(null); }} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-navy transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-45"><Check size={14} /> Save changes</button></div>
          </footer>
        </section>
      </div>}
    </div>,
    document.body,
  );
}
