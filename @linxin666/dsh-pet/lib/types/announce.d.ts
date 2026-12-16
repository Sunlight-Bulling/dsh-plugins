export interface PetAnnouncement {
    source: string;
    kind: 'balance' | 'cost' | 'plan';
    title: string;
    amount?: string;
    percent?: number;
    resetAt?: string;
    note?: string;
    tone: 'ok' | 'warn' | 'low';
    ttlMs: number;
    at: number;
}
export declare const ANNOUNCE_DEFAULT_TTL_MS = 10000;
export declare const MAX_ANNOUNCEMENTS = 4;
export declare const ANNOUNCE_MAX_TTL_MS = 7200000;
export declare function parseAnnouncement(input: unknown, now: number): PetAnnouncement | undefined;
export declare function announcementFresh(announcement: PetAnnouncement, now: number): boolean;
//# sourceMappingURL=announce.d.ts.map