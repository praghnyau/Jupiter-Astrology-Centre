import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getBooking, notifyPayment, updatePayment } from "@/lib/server";

const schema = z.object({ reference: z.string().regex(/^JAC-\d{4}-[A-F0-9]{12}$/), razorpay_order_id: z.string().min(1), razorpay_payment_id: z.string().min(1), razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i) });

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success || !process.env.RAZORPAY_KEY_ID || /REPLACE|YOUR_/i.test(process.env.RAZORPAY_KEY_ID) || !process.env.RAZORPAY_KEY_SECRET || /REPLACE|YOUR_/i.test(process.env.RAZORPAY_KEY_SECRET)) return NextResponse.json({ error: "Payment could not be verified. Check the Razorpay keys in .env.local." }, { status: 400 });
    const { reference, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
    const booking = await getBooking(reference);
    if (!booking || booking.razorpay_order_id !== razorpay_order_id) return NextResponse.json({ error: "Payment does not match this booking." }, { status: 400 });
    const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest();
    const supplied = Buffer.from(razorpay_signature, "hex");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return NextResponse.json({ error: "Payment signature is invalid." }, { status: 400 });
    const key = process.env.RAZORPAY_KEY_ID;
    const providerResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${key}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}` },
      cache: "no-store",
    });
    if (!providerResponse.ok) return NextResponse.json({ error: "Razorpay could not confirm this payment yet." }, { status: 502 });
    const payment = await providerResponse.json();
    if (payment.order_id !== razorpay_order_id || payment.amount !== booking.amount * 100 || payment.currency !== "INR" || payment.status !== "captured") {
      return NextResponse.json({ error: "The payment is not captured for this consultation amount." }, { status: 400 });
    }
    await updatePayment(reference, { payment_status: "paid", razorpay_payment_id });
    await notifyPayment(reference, razorpay_payment_id).catch(() => undefined);
    return NextResponse.json({ verified: true, reference, paymentId: razorpay_payment_id });
  } catch {
    return NextResponse.json({ error: "We could not verify the payment. Please contact us with your booking reference." }, { status: 500 });
  }
}
