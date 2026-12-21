import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import { z } from 'zod';

/** The browser's passkey answer. The WebAuthn library checks the rest of it. */
const passkeyAnswer = z.looseObject({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal('public-key'),
  response: z.looseObject({ clientDataJSON: z.string().max(10_000) }),
  clientExtensionResults: z.looseObject({}).default({}),
});

export const setupSchema = z.object({
  response: passkeyAnswer.transform((v) => v as unknown as RegistrationResponseJSON),
});

export const unlockSchema = z.object({
  response: passkeyAnswer.transform((v) => v as unknown as AuthenticationResponseJSON),
});
