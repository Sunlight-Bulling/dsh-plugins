import type { RuntimeRemote } from '../settings/runtime-contract.js';
import type { Translator } from './locales.js';
/** The card itself: list routes, run one, report. */
export declare function WizardCard({ api, t }: {
    api: RuntimeRemote;
    t: Translator;
}): import("react").JSX.Element;
