// postdeck: present a blog post as slides. Markup spec: llms.txt
// Indexes are 0-based. URLs use 1-based #slide-N.

export interface PostdeckProblem {
  /** Stable code such as "PD003". */
  code: string;
  level: "error" | "warn" | "info";
  message: string;
  /** What to change in the markup. */
  fix: string;
  element: Element | null;
}

export interface PostdeckChangeDetail {
  index: number;
  step: number;
  slide: HTMLElement;
}

export interface Postdeck {
  readonly version: string;
  /** Find the deck root (or use `root`), add the Present button and key handling. Safe to call twice. */
  init(root?: Element): Postdeck;
  /** Start presenting at slide `index` (default: the slide nearest the top of the viewport). */
  start(index?: number): void;
  stop(): void;
  next(): void;
  prev(): void;
  /** Go to slide `index`, at step `step` (-1 = last step). Starts presenting if needed. */
  go(index: number, step?: number): void;
  /** Lay out one slide per page and open the print dialog. */
  print(): Promise<void>;
  /** Check the markup, log a grouped report and return the problems. */
  validate(): PostdeckProblem[];
  readonly index: number;
  readonly step: number;
  readonly presenting: boolean;
  /** Slide elements while presenting or printing, otherwise empty. */
  readonly slides: HTMLElement[];
}

declare const postdeck: Postdeck;
export default postdeck;
export const version: string;
export function init(root?: Element): Postdeck;
export function start(index?: number): void;
export function stop(): void;
export function next(): void;
export function prev(): void;
export function go(index: number, step?: number): void;
export function print(): Promise<void>;
export function validate(): PostdeckProblem[];
export const api: Postdeck;

declare global {
  interface Window {
    postdeck: Postdeck;
  }
  interface HTMLElementEventMap {
    "postdeck:enter": CustomEvent<{ index: number }>;
    "postdeck:exit": CustomEvent<{ index: number }>;
    "postdeck:change": CustomEvent<PostdeckChangeDetail>;
    "postdeck:play": CustomEvent<{ index: number }>;
  }
}
