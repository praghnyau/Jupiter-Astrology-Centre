import { NextResponse } from "next/server";
import { z } from "zod";
import { getApprovedReviews, saveReview } from "@/lib/server";

const schema = z.object({
  displayName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().min(15).max(1500),
  bookingReference: z.string().trim().max(40).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please check your name, rating and review." }, { status: 400 });
    const { displayName, rating, review, bookingReference } = parsed.data;
    await saveReview({ display_name: displayName, rating, review_text: review, booking_reference: bookingReference || null });
    return NextResponse.json({ received: true, moderated: true });
  } catch {
    return NextResponse.json({ error: "We could not save your review. Please try again shortly." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const reviews = await getApprovedReviews();
    return NextResponse.json({ reviews }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Reviews are temporarily unavailable." }, { status: 503 });
  }
}
