import { useState } from "react";
import { Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function AiDraftPanel({ content, label = "AI Draft" }: { content: string; label?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-blue-200 dark:border-blue-800 rounded-lg overflow-hidden">
      <button
        data-testid="button-ai-draft-toggle"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors text-left"
      >
        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
        <span className="text-sm font-medium text-blue-800 dark:text-blue-200 flex-1">{label}</span>
        <span className="text-xs text-blue-600 dark:text-blue-400 mr-1">AI-Generated — Human Review Required</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        )}
      </button>
      {open && (
        <div className="px-4 py-4 bg-white dark:bg-gray-900 border-t border-blue-200 dark:border-blue-800">
          <pre className="text-xs text-foreground font-mono whitespace-pre-wrap leading-relaxed">
            {content}
          </pre>
        </div>
      )}
    </div>
  );
}
