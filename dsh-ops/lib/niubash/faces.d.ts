/** Command family the frozen Niubash winuxcmd actually implements (#966, #973).
 *
 * Two measured sources: upstream's activate-winuxcmd.sh and the applet list the
 * frozen payload advertises through `winuxcmd wpm links list` (171 applets), plus
 * the six external utility faces non-shell callers need (`env`, `false`, `kill`,
 * `test`, `[`, `true`), minus the applets the multi-call binary answers with
 * "command not found" (measured: jq, link): a generated argv0 stub for those would
 * only shadow the system command with an entry that cannot run it. bash/sh keep
 * their original Niubash shims.
 *
 * The list must stay in step with the binary in both directions: an omitted
 * applet is simply missing from the prepared PATH (#973), while a face the
 * binary no longer implements keeps shadowing a system command (#966).
 */
export declare const NIUBASH_FACES: readonly string[];
/** The multi-call binary every face dispatches to. */
export declare const NIUBASH_WINUXCMD = "winuxcmd/usr/bin/winuxcmd.exe";
/** Payload-relative path of one argv0 face. */
export declare const niubashFacePath: (face: string) => string;
