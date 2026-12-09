"use client";

import { useState } from "react";

export default function PasswordInput({
  id,
  name,
  autoComplete,
  required = false,
  minLength,
  maxUtf8Bytes,
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={isVisible ? "text" : "password"}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        onInput={(event) => {
          if (maxUtf8Bytes) {
            const byteLength = new TextEncoder().encode(
              event.currentTarget.value,
            ).length;
            event.currentTarget.setCustomValidity(
              byteLength > maxUtf8Bytes
                ? `Use a password of at most ${maxUtf8Bytes} UTF-8 bytes.`
                : "",
            );
          }
        }}
        className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 pr-12 text-primary outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
      <button
        type="button"
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
        className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-5 w-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12s-3.5 6.75-9.75 6.75S2.25 12 2.25 12Z"
          />
          <circle cx="12" cy="12" r="2.75" />
          {isVisible && (
            <path strokeLinecap="round" d="m3 3 18 18" />
          )}
        </svg>
      </button>
    </div>
  );
}
