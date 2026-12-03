// Editor state: undoable project history plus transient drag preview.

import { commit, createHistory, redo, undo, type History } from '../core/history.ts';
import type { Project } from '../core/types.ts';

export interface EditorState {
  history: History<Project>;
  /** Uncommitted project shown while dragging. */
  preview: Project | null;
  selection: string[];
}

export type EditorAction =
  | { type: 'apply'; fn: (p: Project) => Project; select?: string[] }
  | { type: 'preview'; project: Project | null }
  | { type: 'commitPreview' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'select'; ids: string[] }
  | { type: 'load'; project: Project }
  /** A view change (e.g. expanding a track): applied everywhere in history, not undoable. */
  | { type: 'view'; fn: (p: Project) => Project };

export function initEditor(p: Project): EditorState {
  return { history: createHistory(p), preview: null, selection: [] };
}

function pruneSelection(sel: string[], p: Project): string[] {
  const ids = new Set(p.clips.map((c) => c.id));
  const next = sel.filter((id) => ids.has(id));
  return next.length === sel.length ? sel : next;
}

export function editorReducer(s: EditorState, a: EditorAction): EditorState {
  switch (a.type) {
    case 'apply': {
      const next = a.fn(s.history.present);
      const history = commit(s.history, next);
      return { history, preview: null, selection: a.select ?? pruneSelection(s.selection, next) };
    }
    case 'preview':
      return { ...s, preview: a.project };
    case 'commitPreview': {
      if (!s.preview) return s;
      return { ...s, history: commit(s.history, s.preview), preview: null };
    }
    case 'undo': {
      const history = undo(s.history);
      return { history, preview: null, selection: pruneSelection(s.selection, history.present) };
    }
    case 'redo': {
      const history = redo(s.history);
      return { history, preview: null, selection: pruneSelection(s.selection, history.present) };
    }
    case 'select':
      return { ...s, selection: a.ids };
    case 'load':
      return initEditor(a.project);
    case 'view': {
      const h = s.history;
      return {
        ...s,
        history: { past: h.past.map(a.fn), present: a.fn(h.present), future: h.future.map(a.fn) },
        preview: s.preview && a.fn(s.preview),
      };
    }
  }
}
