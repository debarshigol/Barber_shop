# Blade & Crown — Mobile-First Barber Shop Booking & Owner Console

A complete, mobile-first Next.js + SQLite (Prisma) PWA for modern barber shops featuring customer appointment booking, full & partial INR (`₹`) payments (UPI / Card / Cash + Razorpay-ready checkout), automatic owner WhatsApp notifications, per-barber profile & pricing management, and Daily / Weekly / Monthly store analytics.

## Features

### Customer Experience (Mobile-First PWA)
- **Discover Barbers & Services (`/`)**: Browse available barbers with editorial photos, ratings, experience, specialties, and each barber's individual pricing (`₹`). Filter by grooming category or search.
- **Live Slot Booking Flow**: Pick one or more services, choose a date from a 14-day calendar strip, select a real-time available slot, and enter contact details.
- **Full & Partial INR Payments**: Choose **Full Payment (100%)**, **Partial Booking Deposit** (configurable % or custom `₹`), or **Pay at Shop** via **UPI**, **Card**, or **Cash** (Razorpay-ready checkout with built-in local test simulation).
- **My Appointments (`/bookings`)**: Look up bookings and payment receipts by mobile number.

### Shop Owner Admin Portal (`/admin`)
- **Secure Admin Login (`/admin/login`)**: Signed HTTP-only JWT cookie authentication.
  - **Demo Owner Email**: `owner@bladeandcrown.in`
  - **Demo Password**: `admin123`
- **Analytics Dashboard (`/admin`)**: Switch between **Daily**, **Weekly**, and **Monthly** views to inspect customers visited, total sales collected (`₹`), pending balances, Full vs Partial paid counts, **Payment Mode breakdown (UPI / Card / Cash)**, trend charts, and per-barber revenue performance.
- **Bookings & Payments Tracker (`/admin/bookings`)**: Filter by payment status (`Full Paid`, `Partial Paid`, `Unpaid`), payment mode (`UPI`, `Card`, `Cash`), or appointment status. Collect remaining balances with 1 tap (recording settlement payment mode and automatically upgrading `Partial Paid` → `Full Paid`).
- **Barbers & Pricing Manager (`/admin/barbers`)**: Add, edit, toggle availability, or delete barbers. Upload barber photos directly from mobile/desktop and configure individual service lists and `₹` rates per barber.
- **Hybrid WhatsApp Integration (`/admin/settings`)**:
  - Automatically triggers a formatted booking alert to the shop owner's WhatsApp number on every new booking (`Customer`, `Barber`, `Services`, `Date & Time`, `Paid vs Balance Due`, `Payment Mode`).
  - Supports **Meta WhatsApp Cloud API** or **Twilio WhatsApp API** out of the box when credentials are added to `.env`, and works immediately in **Hybrid Demo Mode** with a live notification feed + 1-tap `wa.me` links.

## Quick Start

```bash
npm install
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the Customer App and [http://localhost:3000/admin](http://localhost:3000/admin) for the Shop Owner Console.

## Configuring Live WhatsApp & Razorpay Keys

Copy `.env.example` to `.env` (already pre-configured for local development) and add optional production keys:

- **Meta WhatsApp Cloud API**: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`
- **Twilio WhatsApp API**: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`
- **Razorpay**: `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
