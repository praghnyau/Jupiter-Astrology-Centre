import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { site } from "@/lib/site";

type Booking = Record<string, unknown> & { reference: string; email: string; full_name: string; amount: number };
const localBookings = new Map<string, Booking>();
const localReviews: Array<{ display_name: string; rating: number; review_text: string; booking_reference: string | null; status: "pending" }> = [];

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

export async function saveBooking(record: Booking) {
  const client = db();
  if (!client) { localBookings.set(record.reference, record); return; }
  const { error } = await client.from("bookings").insert(record);
  if (error) throw new Error("Booking storage is unavailable.");
}

export async function saveReview(review: { display_name: string; rating: number; review_text: string; booking_reference: string | null }) {
  const pending = { ...review, status: "pending" as const };
  const client = db();
  if (!client) { localReviews.push(pending); return; }
  const { error } = await client.from("reviews").insert(pending);
  if (error) throw new Error("Review storage is unavailable.");
}

export async function getApprovedReviews() {
  const client = db();
  if (!client) return [];
  const { data, error } = await client.from("reviews").select("display_name,rating,review_text,created_at").eq("status", "approved").order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error("Review storage is unavailable.");
  return data || [];
}

export async function updatePayment(reference: string, data: Record<string, unknown>) {
  const client = db();
  if (!client) {
    const current = localBookings.get(reference);
    if (!current) throw new Error("Booking not found.");
    localBookings.set(reference, { ...current, ...data });
    return;
  }
  const { error } = await client.from("bookings").update(data).eq("reference", reference);
  if (error) throw new Error("Could not update booking payment status.");
}

export async function getBooking(reference: string) {
  const client = db();
  if (!client) return localBookings.get(reference) || null;
  const { data, error } = await client.from("bookings").select("*").eq("reference", reference).maybeSingle();
  if (error) throw new Error("Booking storage is unavailable.");
  return data as Booking | null;
}

export async function notifyBooking(record: Booking) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, OWNER_EMAIL } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) return;
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
  const details = `Reference: ${record.reference}\nService amount: ₹${record.amount}`;
  await Promise.all([
    transport.sendMail({ from: SMTP_FROM, to: record.email, subject: `Your consultation request · ${record.reference}`, text: `Thank you, ${record.full_name}. Your request has been received. Payment is pending.\n\n${details}` }),
    transport.sendMail({ from: SMTP_FROM, to: OWNER_EMAIL || site.email, subject: `New consultation request · ${record.reference}`, text: `${record.full_name} · ${record.email}\n${details}` }),
  ]);
}

export async function notifyContact(email: string, name: string, message: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, OWNER_EMAIL } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) return;
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
  await transport.sendMail({ from: SMTP_FROM, to: OWNER_EMAIL || site.email, replyTo: email, subject: `Website enquiry from ${name}`, text: message });
}

export async function notifyPayment(reference: string, paymentId: string) {
  const record = await getBooking(reference);
  if (!record) return;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, OWNER_EMAIL } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) return;
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
  const details = `Booking reference: ${reference}\nAmount paid: ₹${record.amount}\nRazorpay payment ID: ${paymentId}`;
  await Promise.all([
    transport.sendMail({ from: SMTP_FROM, to: record.email, subject: `Payment received · ${reference}`, text: `Thank you, ${record.full_name}. Your consultation payment is confirmed.\n\n${details}` }),
    transport.sendMail({ from: SMTP_FROM, to: OWNER_EMAIL || site.email, subject: `Payment received · ${reference}`, text: details }),
  ]);
}

export function hasEmail() { return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SMTP_FROM); }
