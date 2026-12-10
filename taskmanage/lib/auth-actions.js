"use server";

import { Buffer } from "node:buffer";
import { hash } from "bcryptjs";
import { CredentialsSignin } from "next-auth";
import { Prisma } from "@prisma/client";
import { redirect, unstable_rethrow } from "next/navigation";
import { signIn, signOut } from "../auth.js";
import { prisma } from "./prisma.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getString(formData, key) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function registrationError(error, name, email) {
  return { error, name, email };
}

export async function registerUser(_previousState, formData) {
  const enteredName = getString(formData, "name");
  const enteredEmail = getString(formData, "email");
  const name = enteredName.trim();
  const email = enteredEmail.trim().toLowerCase();
  const password = getString(formData, "password");
  const confirmPassword = getString(formData, "confirmPassword");

  if (!name || name.length > 100) {
    return registrationError(
      "Enter a name of 1 to 100 characters.",
      enteredName,
      enteredEmail,
    );
  }

  if (email.length > 254 || !emailPattern.test(email)) {
    return registrationError("Enter a valid email address.", enteredName, enteredEmail);
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return registrationError(
      "Use a password of at least 8 characters and at most 72 bytes.",
      enteredName,
      enteredEmail,
    );
  }

  if (password !== confirmPassword) {
    return registrationError("The passwords do not match.", enteredName, enteredEmail);
  }

  try {
    const passwordHash = await hash(password, 12);
    await prisma.user.create({
      data: { name, email, passwordHash },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return registrationError(
        "An account with this email already exists.",
        enteredName,
        enteredEmail,
      );
    }

    console.error("Registration failed.", error);
    return registrationError(
      "Could not create your account. Please try again.",
      enteredName,
      enteredEmail,
    );
  }

  redirect("/login?registered=1");
}

export async function loginUser(_previousState, formData) {
  const enteredEmail = getString(formData, "email");
  const email = enteredEmail.trim().toLowerCase();
  const password = getString(formData, "password");

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/onboarding",
    });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CredentialsSignin) {
      return { error: "Email or password is incorrect.", email: enteredEmail };
    }

    console.error("Login failed.", error);
    return { error: "Could not sign in. Please try again.", email: enteredEmail };
  }

  return { error: "Unable to sign in. Please try again.", email: enteredEmail };
}

export async function logoutUser() {
  try {
    await signOut({ redirectTo: "/login" });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Logout failed.", error);
    return { error: "Could not sign out. Please try again." };
  }
}
