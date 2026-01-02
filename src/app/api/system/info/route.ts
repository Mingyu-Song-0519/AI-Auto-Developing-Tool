import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        cwd: process.cwd(),
        platform: process.platform,
        nodeVersion: process.version
    });
}
