"use client";

import { useEffect, useState } from "react";
import Editor from "react-simple-code-editor";
import Prism from "prismjs";
import "prismjs/components/prism-markup";
import "prismjs/themes/prism-tomorrow.css";
import { cn } from "@/lib/utils";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
  className?: string;
  readOnly?: boolean;
}

export function CodeEditor({
  value,
  onChange,
  language = "markup",
  placeholder = "Enter code...",
  minHeight = "200px",
  maxHeight = "300px",
  className,
  readOnly = false,
}: CodeEditorProps) {
  const [lineCount, setLineCount] = useState(1);

  useEffect(() => {
    const lines = (value || "").split("\n").length;
    setLineCount(lines);
  }, [value]);

  const highlightCode = (code: string) => {
    try {
      return Prism.highlight(code || "", Prism.languages[language] || Prism.languages.markup, language);
    } catch {
      return code;
    }
  };

  // Generate line numbers as a string for the gutter
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1).join("\n");

  return (
    <div
      className={cn(
        "rounded-lg border-[0.5px] border-border w-full overflow-hidden",
        "bg-[#1d1f21]",
        className
      )}
      style={{ maxHeight }}
    >
      <div
        className="overflow-auto"
        style={{ minHeight, maxHeight }}
      >
        <div className="inline-flex min-h-full min-w-full">
          {/* Line Numbers - Sticky on left */}
          <div
            className="flex-shrink-0 bg-[#1d1f21] border-r border-[#373b41] select-none sticky left-0 z-10"
            style={{ minWidth: "48px" }}
          >
            <pre
              className="text-[13px] text-[#636d83] font-mono leading-[1.5] text-right pr-3 pl-3 py-[10px] m-0"
              style={{ background: "transparent" }}
            >
              {lineNumbers}
            </pre>
          </div>

          {/* Code Editor */}
          <div className="flex-shrink-0">
            <Editor
              value={value || ""}
              onValueChange={onChange}
              highlight={highlightCode}
              disabled={readOnly}
              placeholder={placeholder}
              padding={10}
              textareaId="code-editor-textarea"
              className="code-editor-container"
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 13,
                lineHeight: 1.5,
                backgroundColor: "transparent",
                minHeight: "100%",
              }}
            />
          </div>
        </div>
      </div>

      <style jsx global>{`
        .code-editor-container {
          background: transparent !important;
        }
        .code-editor-container textarea {
          outline: none !important;
          background: transparent !important;
          caret-color: #fff !important;
          color: #c5c8c6 !important;
          white-space: pre !important;
        }
        .code-editor-container textarea::placeholder {
          color: #636d83 !important;
        }
        .code-editor-container pre {
          color: #c5c8c6 !important;
          white-space: pre !important;
          word-wrap: normal !important;
        }
        /* Tomorrow Night theme overrides */
        .code-editor-container .token.comment,
        .code-editor-container .token.prolog,
        .code-editor-container .token.doctype,
        .code-editor-container .token.cdata {
          color: #969896 !important;
        }
        .code-editor-container .token.punctuation {
          color: #c5c8c6 !important;
        }
        .code-editor-container .token.property,
        .code-editor-container .token.tag,
        .code-editor-container .token.constant,
        .code-editor-container .token.symbol,
        .code-editor-container .token.deleted {
          color: #cc6666 !important;
        }
        .code-editor-container .token.boolean,
        .code-editor-container .token.number {
          color: #de935f !important;
        }
        .code-editor-container .token.selector,
        .code-editor-container .token.attr-name,
        .code-editor-container .token.string,
        .code-editor-container .token.char,
        .code-editor-container .token.builtin,
        .code-editor-container .token.inserted {
          color: #b5bd68 !important;
        }
        .code-editor-container .token.operator,
        .code-editor-container .token.entity,
        .code-editor-container .token.url,
        .code-editor-container .token.variable {
          color: #8abeb7 !important;
        }
        .code-editor-container .token.atrule,
        .code-editor-container .token.attr-value,
        .code-editor-container .token.function,
        .code-editor-container .token.class-name {
          color: #f0c674 !important;
        }
        .code-editor-container .token.keyword {
          color: #b294bb !important;
        }
        .code-editor-container .token.regex,
        .code-editor-container .token.important {
          color: #8abeb7 !important;
        }
      `}</style>
    </div>
  );
}
