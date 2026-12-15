export interface Live2dVendorApp {
    canvas: HTMLCanvasElement;
    stage: {
        addChild(child: unknown): unknown;
    };
    renderer: {
        readonly width: number;
        readonly height: number;
        resize(width: number, height: number): void;
    };
    init(options: Record<string, unknown>): Promise<void>;
    destroy(rendererOptions?: boolean | {
        removeView?: boolean;
        releaseGlobalResources?: boolean;
    }, options?: Record<string, unknown>): void;
}
export interface Live2dVendorModel {
    automator: {
        autoUpdate: boolean;
    };
    anchor: {
        set(x: number, y?: number): void;
    };
    position: {
        set(x: number, y: number): void;
    };
    scale: {
        set(x: number, y?: number): void;
    };
    readonly width: number;
    readonly height: number;
    internalModel: {
        settings: {
            motions?: Record<string, unknown[]>;
            hitAreas?: readonly {
                Name?: string;
            }[];
        };
    };
    motion(group: string, index?: number): Promise<unknown>;
    expression(name?: string): unknown;
    hitTest(x: number, y: number): string[];
    on(event: string, fn: () => void): unknown;
    destroy(options?: {
        children?: boolean;
        texture?: boolean;
        baseTexture?: boolean;
    }): void;
}
export interface Live2dVendor {
    Application: new () => Live2dVendorApp;
    extensions: {
        add(...items: unknown[]): void;
    };
    Live2DPlugin: unknown;
    configureCubismSDK(options: Record<string, unknown>): void;
    Live2DModel: {
        from(source: string, options?: Record<string, unknown>): Promise<Live2dVendorModel>;
    };
}
declare global {
    interface Window {
        Live2DCubismCore?: unknown;
        __dshPetLive2d?: Live2dVendor;
    }
}
type ScriptInjector = (src: string) => Promise<void>;
export interface Live2dRuntimeProbe {
    inject?: ScriptInjector;
}
export declare function ensureCubismCore(probe?: Live2dRuntimeProbe): Promise<boolean>;
export declare function ensureLive2dVendor(probe?: Live2dRuntimeProbe): Promise<Live2dVendor | undefined>;
export declare function resetLive2dRuntime(): void;
export {};
//# sourceMappingURL=runtime.d.ts.map