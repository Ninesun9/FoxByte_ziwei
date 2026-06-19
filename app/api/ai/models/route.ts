import { NextResponse } from 'next/server';
import { getAvailableModels } from '@/lib/ai/providers';

export async function GET() {
  return NextResponse.json({ models: getAvailableModels() });
}
