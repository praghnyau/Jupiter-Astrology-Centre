# Jupiter Astrology Centre

A responsive Next.js consultation website. Business details, service descriptions, durations, prices, and social/contact links are in `src/lib/site.ts`. The astrologer portrait is an abstract illustration; no credentials or achievements are asserted.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add whichever integrations you want to use.
3. Start the development server with `npm run dev`.

Consultation requests open WhatsApp with the details entered in the form. Review submissions are stored with a pending status and are not automatically published; check that feedback is genuine and has permission before displaying it. Without Supabase credentials, review submissions are kept in server memory for local development and disappear on restart. Without SMTP settings, contact form email notifications are skipped; the form points visitors to the displayed contact details.

## Supabase bookings

Create a Supabase project and run `supabase/schema.sql` in its SQL editor. Set `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. The service role key must never use a `NEXT_PUBLIC_` prefix or be sent to the browser. The schema enables row-level security; application access uses the server-only service role. New reviews enter `public.reviews` as `pending`; change status to `approved` only after confirming authenticity and publication permission. Review retention, access, backups and privacy disclosures before taking real customer birth details.

## Razorpay Checkout

Set a matching Razorpay Key ID and Key Secret from the same Dashboard mode in the git-ignored `.env.local` file. `.env.example` contains fake placeholders only. Only `RAZORPAY_KEY_ID` is sent to Checkout in the browser; `RAZORPAY_KEY_SECRET` is used only by backend routes. The server creates an INR order at `/api/bookings`, stores the order ID against its booking reference, validates the Checkout signature at `/api/payments/verify`, then checks Razorpay's payment record for matching order, amount, INR currency and captured status. Only after the server confirms payment does the browser open WhatsApp with the consultation details, booking reference and payment ID. Test keys simulate payments; Live keys collect real money.

After changing `.env.local`, restart the Next.js development server so it loads the new keys. For persistent booking records, configure Supabase as described above. Without Supabase, bookings use process memory and are lost when the server restarts; this fallback is for development only. For production, deploy over HTTPS, use persistent storage, configure Razorpay webhooks for reliable asynchronous payment updates, and set up monitoring and backups.

## Email notifications

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `OWNER_EMAIL`. Booking request and payment confirmation messages go to the customer; owner notifications are sent when `OWNER_EMAIL` is configured. Contact messages go to the owner and use the sender's address as reply-to. Notifications are best-effort: booking storage and payment verification do not fail if an email provider is temporarily unavailable.

## Editable business details

Update `src/lib/site.ts` for the astrologer label/credentials, contact channels, location, hours, social profiles, service pricing and copy. The current contact email, WhatsApp number and Instagram username are set to the details supplied by the business owner.
