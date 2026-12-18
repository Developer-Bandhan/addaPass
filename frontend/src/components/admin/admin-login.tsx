"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { adminLogin, getAdminMe } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { showError } from "@/lib/notify";

/** A full page load, so that the password does not stay in memory. */
const openPanel = () => window.location.replace("/admin");

export function AdminLogin() {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [isPasswordRight, setIsPasswordRight] = useState(false);
  /** The key for the authenticator app, only at the very first login. */
  const [setup, setSetup] = useState<{ secret: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [isWrong, setIsWrong] = useState(false);

  // Someone who is already logged in goes straight to the panel.
  useEffect(() => {
    getAdminMe().then(openPanel, () => {});
  }, []);

  function reject(problem: unknown) {
    setIsWrong(true);
    showError(problem);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!isPasswordRight && !password) return reject("Enter the password.");
    if (isPasswordRight && code.length !== 6) return reject("Enter the 6-digit code.");
    setBusy(true);
    setIsWrong(false);
    try {
      const result = await adminLogin(password, isPasswordRight ? code : null);
      if (result.status === "ok") return openPanel();
      setSetup(result.setup);
      setIsPasswordRight(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) reject(err);
      else showError(err);
      setCode("");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {!isPasswordRight ? (
        <>
          <h1 className="text-xl font-bold tracking-tight text-stone-900">Admin login</h1>
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(text) => {
              setPassword(text);
              setIsWrong(false);
            }}
            hasError={isWrong}
            autoFocus
          />
        </>
      ) : (
        <div className="animate-rise space-y-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900">
              {setup ? "Connect your phone" : "Enter the code"}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-stone-600">
              {setup
                ? "Scan this QR with the Google Authenticator app, then enter the code it shows. You do this only once."
                : "Open Google Authenticator and enter the code for AddaPass."}
            </p>
          </div>
          {setup && (
            <div className="space-y-2 text-center text-[13px] text-stone-600">
              <QRCodeSVG value={setup.url} size={176} marginSize={2} className="mx-auto" />
              <p>
                On this phone?{" "}
                <a
                  href={setup.url}
                  className="font-semibold text-stone-900 underline underline-offset-2"
                >
                  Open the app
                </a>{" "}
                or type this key:
              </p>
              <p className="font-mono break-all text-stone-900 select-all">{setup.secret}</p>
            </div>
          )}
          <TextField
            label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(text) => {
              setCode(text.replace(/\D/g, ""));
              setIsWrong(false);
            }}
            hasError={isWrong}
            autoFocus
          />
        </div>
      )}
      <Button type="submit" variant="dark" busy={busy} className="w-full">
        {isPasswordRight ? "Log in" : "Continue"}
      </Button>
    </form>
  );
}
