import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { type Diagnostic, setDiagnostics } from "@codemirror/lint";
import { EditorState, type Extension } from "@codemirror/state";
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { CODE } from "../code-colors";

export type Mark = { line: number; column: number; level: "error" | "warning"; message: string };
export type Editor = {
  read: () => string;
  /** Replaces everything, and forgets what there was to undo. */
  write: (text: string) => void;
  /** Underlines these places in the code. */
  mark: (marks: Mark[]) => void;
};

/** The same colors as the code in the docs. */
const COLORS = HighlightStyle.define([
  { tag: [tags.comment, tags.punctuation, tags.angleBracket, tags.bracket, tags.separator, tags.definitionOperator], color: CODE.quiet },
  { tag: [tags.tagName, tags.keyword, tags.definitionKeyword, tags.modifier, tags.operatorKeyword], color: CODE.tag },
  { tag: [tags.string, tags.attributeValue, tags.className, tags.number, tags.unit, tags.color, tags.atom], color: CODE.text },
  { tag: [tags.propertyName, tags.variableName], color: CODE.property },
]);

/** Shades come from the panel's theme, so there is nothing here to keep in step. */
const LOOK = EditorView.theme(
  {
    "&": { height: "100%", color: CODE.plain, backgroundColor: "transparent" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.5rem", overflow: "auto" },
    ".cm-content": { padding: "0.75rem 0", caretColor: CODE.plain, fontVariantLigatures: "none" },
    ".cm-line": { padding: "0 1.25rem 0 0.75rem" },
    ".cm-gutters": { backgroundColor: "var(--color-raised)", color: CODE.quiet, border: "none" },
    ".cm-lineNumbers .cm-gutterElement": { minWidth: "2.75rem", padding: "0 0.5rem 0 0" },
    ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "transparent" },
    "&.cm-focused .cm-activeLine": { backgroundColor: "var(--color-tint)" },
    "&.cm-focused .cm-activeLineGutter": { color: CODE.plain },
    ".cm-cursor": { borderLeftColor: CODE.plain },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
      backgroundColor: "rgb(125 211 252 / 0.25)",
    },
    "&.cm-focused .cm-matchingBracket": { backgroundColor: "rgb(125 211 252 / 0.2)" },
    ".cm-tooltip": {
      backgroundColor: "var(--color-page)",
      border: "1px solid var(--color-line-strong)",
      borderRadius: "0.5rem",
      fontFamily: "var(--font-sans)",
      fontSize: "0.8125rem",
      maxWidth: "min(24rem, 90vw)",
    },
    ".cm-diagnostic": { border: "none", padding: "0.375rem 0.625rem", color: CODE.plain },
  },
  { dark: true },
);

const LANGUAGES: Record<"html" | "css", () => Extension> = { html: () => html({ autoCloseTags: false }), css: () => css() };

/** The id of the line that says how to leave with the keyboard. */
const LEAVE_HINT = "leave-editor";

type Options = { label: string; language: "html" | "css"; isReadOnly?: boolean; onChange?: () => void };

/** A code editor inside `parent`. Tab indents. Escape and then Tab moves on, for people using only the keyboard. */
export function createEditor(parent: HTMLElement, { label, language, isReadOnly = false, onChange }: Options): Editor {
  const extensions: Extension = [
    lineNumbers(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    keymap.of([...defaultKeymap, ...historyKeymap, ...(isReadOnly ? [] : [indentWithTab])]),
    LANGUAGES[language](),
    syntaxHighlighting(COLORS),
    LOOK,
    EditorState.readOnly.of(isReadOnly),
    // Read-only code still takes focus, but should not bring up a phone's keyboard.
    EditorView.contentAttributes.of({ "aria-label": label, ...(isReadOnly ? { inputmode: "none" } : { "aria-describedby": LEAVE_HINT }) }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onChange?.();
    }),
  ];
  const view = new EditorView({ parent, state: EditorState.create({ extensions }) });

  const place = ({ line, column, level, message }: Mark): Diagnostic[] => {
    if (line > view.state.doc.lines) return [];
    const { from, text } = view.state.doc.line(line);
    const length = /^[^\s"'`]+/.exec(text.slice(column - 1))?.[0].length ?? 1;
    const start = Math.min(from + column - 1, from + text.length);
    return [{ from: start, to: Math.min(start + length, from + text.length), severity: level, message }];
  };

  return {
    read: () => view.state.doc.toString(),
    write: (text) => view.setState(EditorState.create({ doc: text, extensions })),
    mark: (marks) => view.dispatch(setDiagnostics(view.state, marks.flatMap(place))),
  };
}
