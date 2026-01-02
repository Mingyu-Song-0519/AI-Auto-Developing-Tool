import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import * as fs from 'fs/promises';

/**
 * Handles PUT /api/skills/[name] to update an existing skill.
 */
export async function PUT(
    request: NextRequest,
    context: { params: Promise<{ name: string }> }
) {
    try {
        const { name } = await context.params;
        const body = await request.json();
        const { content } = body;

        if (!content) {
            return NextResponse.json(
                { error: 'content is required' },
                { status: 400 }
            );
        }

        // Sanitize name to prevent directory traversal
        const safeName = path.basename(name).replace(/\.md$/, '');
        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');
        const fileName = `${safeName}.md`;
        const filePath = path.join(skillsDir, fileName);

        // Check if exists
        try {
            await fs.access(filePath);
        } catch {
            return NextResponse.json(
                { error: 'Skill not found' },
                { status: 404 }
            );
        }

        await fs.writeFile(filePath, content, 'utf-8');

        return NextResponse.json({
            message: `Skill "${safeName}" updated successfully`,
        });
    } catch (error) {
        console.error('Failed to update skill:', error);
        return NextResponse.json(
            { error: 'Failed to update skill' },
            { status: 500 }
        );
    }
}

/**
 * Handles DELETE /api/skills/[name] to erase a skill file.
 */
export async function DELETE(
    request: NextRequest,
    context: { params: Promise<{ name: string }> }
) {
    try {
        const { name } = await context.params;

        // Sanitize name
        const safeName = path.basename(name).replace(/\.md$/, '');
        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');
        const fileName = `${safeName}.md`;
        const filePath = path.join(skillsDir, fileName);

        // Check if exists
        try {
            await fs.access(filePath);
        } catch {
            return NextResponse.json(
                { error: 'Skill not found' },
                { status: 404 }
            );
        }

        await fs.unlink(filePath);

        return NextResponse.json({
            message: `Skill "${safeName}" deleted successfully`,
        });
    } catch (error) {
        console.error('Failed to delete skill:', error);
        return NextResponse.json(
            { error: 'Failed to delete skill' },
            { status: 500 }
        );
    }
}
