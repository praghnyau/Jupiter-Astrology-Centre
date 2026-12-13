import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { services } from "@/lib/site";
import { notifyBooking, saveBooking, updatePayment } from "@/lib/server";

const schema = z.object({
  fullName: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(24).regex(/^\+?[0-9 ()-]+$/),
  dateOfBirth: z.string().date(), timeOfBirth: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  placeOfBirth: z.string().trim().min(2).max(120), gender: z.string().max(30).optional(),
  serviceId: z.string().min(1), preferredDate: z.string().date(), preferredTime: z.string().min(1).max(40),
  questions: z.string().max(1500).optional(), method: z.enum(["Online", "In-person", "Phone"]),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please check the form fields and try again." }, { status: 400 });
    const data = parsed.data;
    const service = services.find(item => item.id === data.serviceId);
    if (!service) return NextResponse.json({ error: "Please choose a valid consultation." }, { status: 400 });
    const key = process.env.RAZORPAY_KEY_ID;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key || !secret || /REPLACE|YOUR_/i.test(key) || /REPLACE|YOUR_/i.test(secret)) return NextResponse.json({ error: "Razorpay is not configured. Add a matching Key ID and Key Secret to .env.local." }, { status: 503 });
    const today = new Date().toISOString().slice(0, 10);
    if (data.dateOfBirth >= today || data.preferredDate < today) return NextResponse.json({ error: "Check the date of birth and preferred consultation date." }, { status: 400 });
    const reference = `JAC-${new Date().getFullYear()}-${randomBytes(6).toString("hex").toUpperCase()}`;
    const record = {
      reference, full_name: data.fullName, email: data.email, phone: data.phone, date_of_birth: data.dateOfBirth,
      time_of_birth: data.timeOfBirth, place_of_birth: data.placeOfBirth, gender: data.gender || null,
      service_id: service.id, preferred_date: data.preferredDate, preferred_time: data.preferredTime,
      questions: data.questions || null, method: data.method, amount: service.price, payment_status: "pending",
    };
    await saveBooking(record);
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
      body: JSON.stringify({ amount: service.price * 100, currency: "INR", receipt: reference, notes: { reference, service: service.title } }),
    });
    const order = await response.json();
    if (!response.ok) return NextResponse.json({ error: "Your request was received, but payment could not be started. Please contact us with your reference.", reference }, { status: 502 });
    // Store the provider order ID for later binding during signature verification.
    await updatePayment(reference, { razorpay_order_id: order.id });
    // Notifications are best-effort; a mail outage should not stop checkout.
    await notifyBooking(record).catch(() => undefined);
    return NextResponse.json({ reference, amount: service.price, paymentEnabled: true, key, orderId: order.id, currency: "INR" });
  } catch {
    return NextResponse.json({ error: "We could not submit your request. Please try again shortly." }, { status: 500 });
  }
}
