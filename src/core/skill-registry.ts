import * as fs from 'fs/promises';
import * as path from 'path';

export interface SkillMetadata {
    name: string;
    version: string;
    description: string;
    content: string;
    isSuperClaude: boolean;
    dependencies: string[];
}

export class SkillRegistry {
    private skills: Map<string, SkillMetadata> = new Map();

    /**
     * Loads skills from the specified directories.
     */
    async loadSkills(directories: string | string[]): Promise<void> {
        this.skills.clear();
        const dirs = Array.isArray(directories) ? directories : [directories];
        for (const directory of dirs) {
            try {
                const resolvedDir = path.resolve(directory);
                const stats = await fs.stat(resolvedDir);
                if (!stats.isDirectory()) {
                    console.warn(`Warning: ${directory} is not a directory.`);
                    continue;
                }
                const files = await fs.readdir(resolvedDir);
                for (const file of files) {
                    if (file.endsWith('.md')) {
                        const filePath = path.join(resolvedDir, file);
                        const fileStats = await fs.stat(filePath);
                        if (fileStats.isFile()) {
                            const content = await fs.readFile(filePath, 'utf-8');
                            const metadata = this.parseSkill(content, file);
                            if (metadata) {
                                this.skills.set(metadata.name, metadata);
                            }
                        }
                    }
                }
            } catch (error) {
                console.warn(`Warning: Failed to load skills from ${directory}. It might not exist.`);
            }
        }
    }

    /**
     * Parses skill metadata from content, with filename fallback.
     */
    private parseSkill(content: string, filename?: string): SkillMetadata | null {
        if (!content.trim()) return null;

        const lines = content.split('\n');
        let name = '';
        let version = '1.0.0';
        let description = '';
        let isSuperClaude = false;
        const dependencies: string[] = [];

        // Attempt to parse headers (limited to first 20 lines for performance)
        for (let i = 0; i < Math.min(lines.length, 20); i++) {
            const line = lines[i].trim();

            if (line.startsWith('# Skill:')) {
                name = line.replace('# Skill:', '').trim();
            } else if (line.startsWith('Version:')) {
                version = line.replace('Version:', '').trim();
            } else if (line.startsWith('Description:')) {
                description = line.replace('Description:', '').trim();
            } else if (line.startsWith('# Version:')) { // Support legacy format
                version = line.replace('# Version:', '').trim();
            } else if (line.startsWith('# Description:')) { // Support legacy format
                description = line.replace('# Description:', '').trim();
            }

            if (line.toLowerCase().includes('superclaude')) {
                isSuperClaude = true;
            }
        }

        // Fallback to filename if name is not in header
        if (!name && filename) {
            // "test-skill.md" -> "test-skill"
            name = filename.replace(/\.md$/, '');
        }

        if (!name) return null;

        // If description is still missing, use the first non-empty, non-header line
        if (!description) {
            for (const line of lines) {
                const trimmed = line.trim();
                // Ignore empty lines, headers, properties with ':', and markdown separators (---, ___, ***)
                if (trimmed && !trimmed.startsWith('#') && !trimmed.includes(':') && !/^[-_*]{3,}$/.test(trimmed)) {
                    description = trimmed;
                    break;
                }
            }
        }

        return {
            name,
            version,
            description: description || `Skill: ${name}`,
            content,
            isSuperClaude: isSuperClaude || name.startsWith('sc:'),
            dependencies,
        };
    }

    getSkill(name: string): SkillMetadata | null {
        return this.skills.get(name) || null;
    }

    getAllSkills(): SkillMetadata[] {
        return Array.from(this.skills.values());
    }
}