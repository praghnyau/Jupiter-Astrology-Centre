-- Run in the Supabase SQL editor before enabling persistent booking storage.
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  full_name text not null,
  email text not null,
  phone text not null,
  date_of_birth date not null,
  time_of_birth text not null,
  place_of_birth text not null,
  gender text,
  service_id text not null,
  preferred_date date not null,
  preferred_time text not null,
  questions text,
  method text not null,
  amount integer not null,
  payment_status text not null default 'pending',
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz not null default now()
);
alter table public.bookings enable row level security;
-- Access is through the server-only service role key; never expose it to a browser.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null,
  booking_reference text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
-- Reviews are not shown publicly automatically. Publish only genuine, approved feedback.
