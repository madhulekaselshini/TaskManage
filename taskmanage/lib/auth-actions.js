"use server";

import { Buffer } from "node:buffer";
import { hash } from "bcryptjs";
import { CredentialsSignin } from "next-auth";
import { Prisma } from "../generated/prisma/client.ts";
import { redirect } from "next/navigation";
import { signIn, signOut } from "../auth.js";
import { prisma } from "./prisma.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getString(formData, key) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerUser(_previousState, formData) {
  const name = getString(formData, "name").trim();
  const email = getString(formData, "email").trim().toLowerCase();
  const password = getString(formData, "password");
  const confirmPassword = getString(formData, "confirmPassword");

  if (!name || name.length > 100) {
    return { error: "Enter a name of 1 to 100 characters." };
  }

  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "Enter a valid email address." };
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return { error: "Use a password of at least 8 characters and at most 72 bytes." };
  }

  if (password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }

  const passwordHash = await hash(password, 12);

  try {
    await prisma.user.create({
      data: { name, email, passwordHash },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "An account with this email already exists." };
    }

    throw error;
  }

  redirect("/login?registered=1");
}

export async function loginUser(_previousState, formData) {
  const email = getString(formData, "email").trim().toLowerCase();
  const password = getString(formData, "password");

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return { error: "Email or password is incorrect." };
    }

    throw error;
  }

  return { error: "Unable to sign in. Please try again." };
}

export async function logoutUser() {
  await signOut({ redirectTo: "/login" });
}
