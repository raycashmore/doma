import { createContext } from 'react';
import type { Dispatch, SetStateAction } from 'react';

/** Unsaved text by field. */
export type TextDrafts = Partial<Record<string, string>>;

/** Held by the screen, so text whose save is rejected is still there when its panel is opened again. */
export const TextDraftsContext = createContext<[TextDrafts, Dispatch<SetStateAction<TextDrafts>>] | null>(null);
