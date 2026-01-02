
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
    return NextResponse.json({ message: 'API Test GET Success' });
}

export async function POST(req: Request) {
    return NextResponse.json({ message: 'API Test POST Success' });
}
