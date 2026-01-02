import { NextResponse } from 'next/server';
import { SkillRegistry } from '@/core/skill-registry';
import { PlanningAgent } from '@/agents/planning-agent';
import { ClaudeCLIService } from '@/core/claude-cli-service';
import path from 'path';
import * as fs from 'fs/promises';
import { createHash } from 'crypto';

const CACHE_FILE = path.join(process.cwd(), 'data', 'skill-analysis-cache.json');

async function getCache() {
    try {
        await fs.mkdir(path.dirname(CACHE_FILE), { recursive: true });
        const content = await fs.readFile(CACHE_FILE, 'utf-8');
        return JSON.parse(content);
    } catch {
        return {};
    }
}

async function saveCache(cache: any) {
    await fs.mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2));
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { skillName, content, checkOnly } = body;

        if (!skillName || !content) {
            return NextResponse.json({ error: 'Skill name and content are required' }, { status: 400 });
        }

        // 1. Generate content hash to detect changes
        const contentHash = createHash('sha256').update(content).digest('hex');

        // 2. Check persistent cache
        const cache = await getCache();
        const cachedEntry = cache[skillName];

        if (cachedEntry && cachedEntry.hash === contentHash) {
            console.log(`[SkillAnalyze] Cache hit for ${skillName}`);
            return NextResponse.json({ summary: cachedEntry.summary, cached: true });
        }

        // If checkOnly is true and we have a cache miss, skip analysis
        if (checkOnly) {
            console.log(`[SkillAnalyze] Cache miss for ${skillName} and checkOnly is true. Skipping analysis.`);
            return NextResponse.json({ summary: null, cached: false, analysisSkipped: true });
        }

        console.log(`[SkillAnalyze] Cache miss or change detected for ${skillName}. Analyzing...`);

        // 3. Fallback to AI analysis
        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');
        const registry = new SkillRegistry();
        await registry.loadSkills(skillsDir);

        const claudeCLI = new ClaudeCLIService();
        const planner = new PlanningAgent(registry, claudeCLI);

        const summary = await planner.summarizeSkill(skillName, content);

        // 4. Update persistent cache
        cache[skillName] = {
            hash: contentHash,
            summary: summary,
            updatedAt: new Date().toISOString()
        };
        await saveCache(cache);

        return NextResponse.json({ summary, cached: false });
    } catch (error) {
        console.error('Skill analysis API error:', error);
        return NextResponse.json({ error: 'Failed to analyze skill' }, { status: 500 });
    }
}
