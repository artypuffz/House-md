import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const existing = await prisma.bookmark.findUnique({ where: { articleId: id } });
  if (existing) {
    await prisma.bookmark.delete({ where: { articleId: id } });
    return NextResponse.json({ bookmarked: false });
  }
  await prisma.bookmark.create({ data: { articleId: id } });
  return NextResponse.json({ bookmarked: true });
}
