import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "bc_owner_session";
export const STAFF_COOKIE_NAME = "bc_staff_session";
export const BARBER_COOKIE_NAME = "bc_barber_session";
export const CUSTOMER_COOKIE_NAME = "bc_customer_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "blade-and-crown-fallback-secret-key-2026";
  return new TextEncoder().encode(secret);
}

export function normalizePhoneKey(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  ownerId: string;
  email: string;
  name: string;
}

export interface BarberSessionPayload {
  barberId: string;
  loginEmail: string;
  name: string;
}

export interface CustomerSessionPayload {
  phone: string;
  name?: string;
}

export interface StaffSessionPayload {
  role: "BARBER";
  name: string;
}

// --- Token Creators ---

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function createBarberToken(payload: BarberSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function createCustomerToken(
  payload: CustomerSessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function createStaffToken(name: string): Promise<string> {
  return new SignJWT({ role: "BARBER", name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(getJwtSecret());
}

// --- Token Verifiers ---

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.ownerId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string"
    ) {
      return {
        ownerId: payload.ownerId,
        email: payload.email,
        name: payload.name,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyBarberToken(
  token: string
): Promise<BarberSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.barberId === "string" &&
      typeof payload.loginEmail === "string" &&
      typeof payload.name === "string"
    ) {
      return {
        barberId: payload.barberId,
        loginEmail: payload.loginEmail,
        name: payload.name,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyCustomerToken(
  token: string
): Promise<CustomerSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.phone === "string" && payload.phone.length >= 7) {
      return {
        phone: payload.phone,
        name: typeof payload.name === "string" ? payload.name : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyStaffToken(
  token: string
): Promise<StaffSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.role === "BARBER" && typeof payload.name === "string") {
      return { role: "BARBER", name: payload.name };
    }
    return null;
  } catch {
    return null;
  }
}

// --- Cookie Helpers ---

export async function setOwnerSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearOwnerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function setBarberSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(BARBER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearBarberSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(BARBER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function setCustomerSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearCustomerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function setStaffSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(STAFF_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export async function clearStaffSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(STAFF_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

// --- Session Readers ---

export async function getAuthenticatedOwner() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  return prisma.owner.findUnique({
    where: { id: payload.ownerId },
    select: { id: true, email: true, name: true, phone: true },
  });
}

export async function getAuthenticatedBarber() {
  const cookieStore = await cookies();
  const token = cookieStore.get(BARBER_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyBarberToken(token);
  if (!payload) return null;

  return prisma.barber.findUnique({
    where: { id: payload.barberId },
    select: {
      id: true,
      name: true,
      role: true,
      photoUrl: true,
      phone: true,
      loginEmail: true,
      isAvailable: true,
    },
  });
}

export async function getAuthenticatedCustomer(): Promise<CustomerSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyCustomerToken(token);
}

export async function getAuthenticatedScanner(): Promise<{
  role: "OWNER" | "BARBER";
  name: string;
  barberId?: string;
} | null> {
  const owner = await getAuthenticatedOwner();
  if (owner) {
    return { role: "OWNER", name: owner.name };
  }
  const barber = await getAuthenticatedBarber();
  if (barber) {
    return { role: "BARBER", name: barber.name, barberId: barber.id };
  }
  const cookieStore = await cookies();
  const staffToken = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  if (!staffToken) return null;
  const staff = await verifyStaffToken(staffToken);
  if (!staff) return null;
  return { role: "BARBER", name: staff.name };
}
