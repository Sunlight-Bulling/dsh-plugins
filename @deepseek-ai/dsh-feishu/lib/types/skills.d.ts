/** The packaged `feishu` entry skill: the DSH guidance, the index of the guides embedded in lark-cli, and how to open them. */
import type { SkillCandidate, SkillDefinition, SkillProvider } from '@deepseek-ai/dsh-skill';
/**
 * Lists the packaged entry while lark-cli is installed, without running it; the entry is read once, when the plugin
 * loads. The catalog caches a listing, so one made while lark-cli was missing lacks the entry until {@link relist}
 * invalidates it.
 */
export declare class FeishuSkillProvider implements SkillProvider {
    private readonly installed;
    private readonly invalidate;
    readonly name = "feishu";
    private readonly candidate;
    private readonly content;
    /** Whether the catalog may hold a listing made while lark-cli was missing. */
    private unlisted;
    /**
     * @param entry - absolute path of the packaged `SKILL.md`, whose frontmatter gives the skill's name and description.
     * @param installed - whether lark-cli, which serves the guides the entry indexes, is in place.
     * @param invalidate - makes the catalog list this provider again.
     * @throws when the entry has no YAML frontmatter, or its frontmatter has no skill name or no description.
     */
    constructor(entry: string, installed: () => boolean, invalidate: () => void);
    list(): Promise<SkillCandidate[]>;
    /**
     * Invalidate the catalog once when lark-cli is in place and a listing was made without it. lark-cli can appear
     * without a download that this plugin finished: a cancelled or failed install script may already have copied it, and
     * the user can run that script in a terminal. The plugin calls this after each download attempt and before each
     * account operation.
     */
    relist(): void;
    get(): Promise<SkillDefinition>;
}
//# sourceMappingURL=skills.d.ts.map