import type { Context } from '@deepseek-ai/cordis';
import type { WebRoute } from '@deepseek-ai/dsh-host-webserver';
import type { PetService } from './service.ts';
export declare const PET_API_PREFIX = "/api/pet";
export declare const PET_ASSET_PREFIX = "/pet";
export declare const PET_ASSET_CAPS: {
    readonly manifest: number;
    readonly image: number;
    readonly model: number;
};
export interface PetAssetCaps {
    manifest: number;
    image: number;
    model: number;
}
export declare function containedRealpath(base: string, candidate: string): string | undefined;
export declare const PET_RUNTIME_PREFIX: string;
export declare const PET_RUNTIME_CAP: number;
export interface PetRuntimeRoots {
    runtimeDir?: string;
    vendorDir?: string;
}
export declare function makePetRoutes(deps: {
    service: PetService;
    ctx: Context;
    assetCaps?: PetAssetCaps;
} & PetRuntimeRoots): WebRoute[];
export { petPackageRoot } from './registry.ts';
//# sourceMappingURL=routes.d.ts.map