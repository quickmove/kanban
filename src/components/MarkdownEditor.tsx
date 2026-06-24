'use client';

import { useState, useEffect } from 'react';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
}

function MarkdownEditor({ value, onChange }: MarkdownEditorProps) {
  const [showPreview, setShowPreview] = useState(false);
  const [MarkdownComponent, setMarkdownComponent] = useState<React.ComponentType<{ children: string; remarkPlugins?: unknown[] }> | null>(null);

  useEffect(() => {
    Promise.all([
      import('react-markdown'),
      import('remark-gfm')
    ]).then(([remarkMod, gfmMod]) => {
      const Markdown = remarkMod.default;
      const remarkGfm = gfmMod.default;
      setMarkdownComponent(() => {
        const Component = (props: { children: string }) => (
          <Markdown remarkPlugins={[remarkGfm]}>{props.children}</Markdown>
        );
        Component.displayName = 'MarkdownPreviewComponent';
        return Component;
      });
    });
  }, []);

  const insertMarkdown = (prefix: string, suffix: string = '') => {
    const textarea = document.getElementById('markdown-editor') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);
    const newText = value.substring(0, start) + prefix + selectedText + suffix + value.substring(end);
    onChange(newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    }, 0);
  };

  return (
    <div className="rounded-xl overflow-hidden border border-white/10 bg-white/5">
      <div className="flex items-center gap-1 p-2 border-b border-white/10 bg-white/5">
        <button
          type="button"
          onClick={() => insertMarkdown('**', '**')}
          className="p-2 text-sm font-bold hover:bg-white/10 rounded-lg text-white/60 hover:text-white transition-colors"
          title="Bold"
        >
          B
        </button>
        <button
          type="button"
          onClick={() => insertMarkdown('*', '*')}
          className="p-2 text-sm italic hover:bg-white/10 rounded-lg text-white/60 hover:text-white transition-colors"
          title="Italic"
        >
          I
        </button>
        <button
          type="button"
          onClick={() => insertMarkdown('__', '__')}
          className="p-2 text-sm underline hover:bg-white/10 rounded-lg text-white/60 hover:text-white transition-colors"
          title="Underline"
        >
          U
        </button>
        <button
          type="button"
          onClick={() => insertMarkdown('~~', '~~')}
          className="p-2 text-sm line-through hover:bg-white/10 rounded-lg text-white/60 hover:text-white transition-colors"
          title="Strikethrough"
        >
          S
        </button>
        <button
          type="button"
          onClick={() => insertMarkdown('<font color="red">', '</font>')}
          className="p-2 text-sm hover:bg-white/10 rounded-lg text-red-400 hover:text-red-300 transition-colors"
          title="Red Text"
        >
          A
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setShowPreview(!showPreview)}
          className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
            showPreview 
              ? 'bg-blue-500/20 text-blue-400' 
              : 'text-white/40 hover:text-white/60 hover:bg-white/5'
          }`}
        >
          {showPreview ? 'Edit' : 'Preview'}
        </button>
      </div>
      <div className="flex min-h-[160px]">
        <textarea
          id="markdown-editor"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full p-4 bg-transparent text-white placeholder-white/30 focus:outline-none resize-none text-sm ${
            showPreview ? 'w-1/2 border-r border-white/10' : ''
          }`}
          rows={6}
          placeholder="Enter Markdown content..."
        />
        {showPreview && (
          <div className="w-1/2 p-4 prose prose-invert prose-sm max-w-none overflow-auto text-white/70">
            {MarkdownComponent ? (
              <MarkdownComponent>{value}</MarkdownComponent>
            ) : (
              <div className="whitespace-pre-wrap">{value}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

MarkdownEditor.displayName = 'MarkdownEditor';
export default MarkdownEditor;
