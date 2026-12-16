/** Managed lark-cli: its location, the download of a missing one, and the JSON output of its commands. */
import type { Context } from '@deepseek-ai/cordis';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
/** The name lark-cli's guides run it by. */
export declare const PROGRAM = "lark-cli";
/**
 * Name the executable file as `@larksuite/cli` installs it.
 * @param platform - the Host platform.
 * @returns `lark-cli`, or `lark-cli.exe` on Windows.
 */
export declare function executableFileName(platform: NodeJS.Platform): string;
/**
 * The managed executable. Without `binDir` it is the one in the installed `@larksuite/cli` package, which only that
 * package's install script puts there: an installation that did not run the script has none until {@link install}
 * runs it.
 */
export declare class LarkCli {
    private readonly subprocess;
    private readonly logger;
    /** Absolute path of `lark-cli`, `lark-cli.exe` on Windows; the file is there while {@link installed} returns true. */
    readonly executable: string;
    /** The `@larksuite/cli` install script; absent when `binDir` names the directory. */
    private readonly installer;
    /**
     * @param binDir - absolute directory override; defaults to the `bin` directory of the installed `@larksuite/cli` package.
     * @param subprocess - runs the install script.
     * @param logger - receives the warning of a failed download.
     * @throws when `binDir` holds no executable `lark-cli`.
     */
    constructor(binDir: string | undefined, subprocess: SubprocessRuntime, logger: Context['logger']);
    /**
     * Check whether the executable is in place.
     * @returns whether {@link executable} is an executable file.
     */
    installed(): boolean;
    /**
     * Download the executable by running the `@larksuite/cli` install script with this process's Node. The script
     * fetches the release archive for this platform from GitHub or an npm mirror, at most 120 seconds per source,
     * verifies its SHA-256 digest, and copies the binary into the package's `bin` directory. A failure other than an
     * abort is logged as a warning with the script's exit and error output before it is thrown, because the account
     * operation that runs the download discards what it throws.
     * @param signal - aborts the script and the commands it runs.
     * @returns after the script's process has exited and the executable is in place.
     * @throws when `binDir` lost its executable, the script cannot start, or it leaves no executable; with the abort
     *   reason after an abort.
     */
    install(signal: AbortSignal): Promise<void>;
    private download;
    private notExecutable;
}
/**
 * Parse one command's JSON output.
 * @param args - the command's native arguments, for the error message.
 * @param output - the complete stream the command wrote the JSON to.
 * @returns unvalidated JSON for the caller to check.
 * @throws when the output is not JSON.
 */
export declare function parseJson(args: readonly string[], output: string): unknown;
//# sourceMappingURL=cli.d.ts.map