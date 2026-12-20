import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "bc_owner_session";
export const STAFF_COOKIE_NAME = "bc_staff_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "blade-and-crown-fallback-secret-key-2026";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  ownerId: string;
  email: string;
  name: string;
}

export interface StaffSessionPayload {
  role: "BARBER";
  name: string;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function createStaffToken(name: string): Promise<string> {
  return new SignJWT({ role: "BARBER", name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(getJwtSecret());
}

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

export async function getAuthenticatedOwner() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const owner = await prisma.owner.findUnique({
    where: { id: payload.ownerId },
    select: { id: true, email: true, name: true, phone: true },
  });
  return owner;
}

export async function getAuthenticatedScanner(): Promise<{
  role: "OWNER" | "BARBER";
  name: string;
} | null> {
  const owner = await getAuthenticatedOwner();
  if (owner) {
    return { role: "OWNER", name: owner.name };
  }
  const cookieStore = await cookies();
  const staffToken = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  if (!staffToken) return null;
  const staff = await verifyStaffToken(staffToken);
  if (!staff) return null;
  return { role: "BARBER", name: staff.name };
}
