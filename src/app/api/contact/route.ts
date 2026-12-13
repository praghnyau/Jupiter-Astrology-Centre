import { NextResponse } from "next/server";
import { z } from "zod";
import { notifyContact } from "@/lib/server";

const schema = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), message: z.string().trim().min(10).max(2000) });
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please check your name, email and message." }, { status: 400 });
    await notifyContact(parsed.data.email, parsed.data.name, parsed.data.message);
    return NextResponse.json({ received: true, notificationConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SMTP_FROM) });
  } catch { return NextResponse.json({ error: "We could not send your message. Please try again shortly." }, { status: 500 }); }
}
