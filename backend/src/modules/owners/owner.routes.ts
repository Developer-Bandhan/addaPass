import { Router } from 'express';
import { requireOwner, requireOwnerEvenIfLocked } from '../../middleware/require-owner';
import * as lock from './owner-lock.controller';
import { getMe, login, logout, requestOtp, signup } from './owner.controller';

export const ownerRoutes = Router();

ownerRoutes.post('/otp', requestOtp);
ownerRoutes.post('/login', login);
ownerRoutes.post('/signup', signup);
ownerRoutes.post('/logout', logout);
ownerRoutes.get('/me', requireOwner, getMe);

// App lock with fingerprint / Face ID. These work on a locked app; each checks what it needs.
ownerRoutes.get('/lock', requireOwnerEvenIfLocked, lock.getLock);
ownerRoutes.post('/lock/setup-options', requireOwnerEvenIfLocked, lock.setupOptions);
ownerRoutes.post('/lock/setup', requireOwnerEvenIfLocked, lock.setup);
ownerRoutes.post('/lock/unlock-options', requireOwnerEvenIfLocked, lock.unlockOptions);
ownerRoutes.post('/lock/unlock', requireOwnerEvenIfLocked, lock.unlock);
ownerRoutes.post('/lock/lock-now', requireOwnerEvenIfLocked, lock.lockNow);
ownerRoutes.delete('/lock', requireOwnerEvenIfLocked, lock.turnOff);
