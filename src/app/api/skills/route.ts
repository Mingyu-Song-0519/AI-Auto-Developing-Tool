import { NextRequest, NextResponse } from 'next/server';
import { SkillRegistry } from '@/core/skill-registry';
import path from 'path';
import * as fs from 'fs/promises';

export async function GET() {
    try {
        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');

        const registry = new SkillRegistry();
        await registry.loadSkills(skillsDir);

        const skills = registry.getAllSkills();

        return NextResponse.json(skills);
    } catch (error) {
        console.error('Failed to fetch skills:', error);
        return NextResponse.json({ error: 'Failed to fetch skills' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { name, content } = body;

        if (!name || !content) {
            return NextResponse.json(
                { error: 'name and content are required' },
                { status: 400 }
            );
        }

        // Sanitize name to prevent directory traversal
        const safeName = path.basename(name).replace(/\.md$/, '');

        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');

        // Ensure directory exists
        try {
            await fs.access(skillsDir);
        } catch {
            await fs.mkdir(skillsDir, { recursive: true });
        }

        const fileName = `${safeName}.md`;
        const filePath = path.join(skillsDir, fileName);

        // Check if already exists
        try {
            await fs.access(filePath);
            return NextResponse.json(
                { error: 'Skill already exists' },
                { status: 409 }
            );
        } catch {
            // Proceed to write
        }

        await fs.writeFile(filePath, content, 'utf-8');

        return NextResponse.json(
            { message: `Skill "${safeName}" created successfully` },
            { status: 201 }
        );
    } catch (error) {
        console.error('Failed to create skill:', error);
        return NextResponse.json(
            { error: 'Failed to create skill' },
            { status: 500 }
        );
    }
}
