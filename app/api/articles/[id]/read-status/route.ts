import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const isRead: boolean = body.isRead ?? true;

  const readStatus = await prisma.readStatus.upsert({
    where: { articleId: id },
    create: { articleId: id, isRead, readAt: isRead ? new Date() : null },
    update: { isRead, readAt: isRead ? new Date() : null },
  });

  return NextResponse.json({ isRead: readStatus.isRead });
}
