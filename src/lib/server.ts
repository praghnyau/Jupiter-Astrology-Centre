import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import nodemailer from "nodemailer";
import { site } from "@/lib/site";

type Booking = Record<string, unknown> & { reference: string; email: string; full_name: string; amount: number };
const localBookings = new Map<string, Booking>();
const localReviews: Array<{ display_name: string; rating: number; review_text: string; booking_reference: string | null; status: "pending" }> = [];

function firestore() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const hasAnyServiceAccountField = Boolean(clientEmail || privateKey);
  const hasCompleteServiceAccount = Boolean(projectId && clientEmail && privateKey);
  if (hasAnyServiceAccountField && !hasCompleteServiceAccount) {
    throw new Error("Firebase service account configuration is incomplete.");
  }
  const canUseApplicationCredentials = Boolean(
    process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_CONFIG || process.env.GOOGLE_CLOUD_PROJECT || process.env.K_SERVICE,
  );
  if (!hasCompleteServiceAccount && !canUseApplicationCredentials) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Firebase credentials are required in production.");
    }
    return null;
  }
  const app = getApps()[0] ?? initializeApp(hasCompleteServiceAccount
    ? { credential: cert({ projectId: projectId!, clientEmail: clientEmail!, privateKey: privateKey! }) }
    : { credential: applicationDefault(), ...(projectId ? { projectId } : {}) });
  return getFirestore(app);
}

export async function saveBooking(record: Booking) {
  const store = firestore();
  if (!store) { localBookings.set(record.reference, record); return; }
  await store.collection("bookings").doc(record.reference).set(record);
}

export async function saveReview(review: { display_name: string; rating: number; review_text: string; booking_reference: string | null }) {
  const pending = { ...review, status: "pending" as const, created_at: new Date().toISOString() };
  const store = firestore();
  if (!store) { localReviews.push(pending); return; }
  await store.collection("reviews").add(pending);
}

export async function getApprovedReviews() {
  const store = firestore();
  if (!store) return [];
  const snapshot = await store.collection("reviews").where("status", "==", "approved").limit(100).get();
  return snapshot.docs.map((doc) => doc.data())
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
    .slice(0, 30)
    .map(({ display_name, rating, review_text, created_at }) => ({ display_name, rating, review_text, created_at }));
}

export async function updatePayment(reference: string, data: Record<string, unknown>) {
  const store = firestore();
  if (!store) {
    const current = localBookings.get(reference);
    if (!current) throw new Error("Booking not found.");
    localBookings.set(reference, { ...current, ...data });
    return;
  }
  const booking = store.collection("bookings").doc(reference);
  if (!(await booking.get()).exists) throw new Error("Booking not found.");
  await booking.update(data);
}

export async function getBooking(reference: string) {
  const store = firestore();
  if (!store) return localBookings.get(reference) || null;
  const snapshot = await store.collection("bookings").doc(reference).get();
  return snapshot.exists ? snapshot.data() as Booking : null;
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
