import { isPairedOrLoopbackAllowed } from "./pair-access.js";
export function isPetAllowed(ctx, request) {
    return isPairedOrLoopbackAllowed(ctx, request);
}
