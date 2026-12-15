export function createSequenceTimeline(sequence, tracks) {
    const itemDurations = sequence.map(animation => tracks[animation].durations.reduce((sum, value) => sum + value, 0));
    const sequenceDuration = itemDurations.reduce((sum, value) => sum + value, 0);
    const locate = (elapsedMs) => {
        let offset = sequenceDuration > 0 ? Math.max(0, elapsedMs) % sequenceDuration : 0;
        let itemIndex = 0;
        while (itemIndex < sequence.length - 1 && offset >= itemDurations[itemIndex]) {
            offset -= itemDurations[itemIndex];
            itemIndex += 1;
        }
        const animation = sequence[itemIndex];
        const track = tracks[animation];
        let frameIndex = 0;
        while (frameIndex < track.frames.length - 1 && offset >= track.durations[frameIndex]) {
            offset -= track.durations[frameIndex];
            frameIndex += 1;
        }
        return { animation, track, frameIndex, offsetInFrame: offset };
    };
    return {
        frameAt(elapsedMs) {
            const point = locate(elapsedMs);
            return { animation: point.animation, frameIndex: point.frameIndex };
        },
        remainingAt(elapsedMs) {
            const point = locate(elapsedMs);
            return Math.max(1, (point.track.durations[point.frameIndex] ?? 0) - point.offsetInFrame);
        },
    };
}
export function sequenceFrameAt(sequence, tracks, elapsedMs) {
    return createSequenceTimeline(sequence, tracks).frameAt(elapsedMs);
}
