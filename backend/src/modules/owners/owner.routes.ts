import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import { getMe, login, logout, requestOtp, signup } from './owner.controller';

export const ownerRoutes = Router();

ownerRoutes.post('/otp', requestOtp);
ownerRoutes.post('/login', login);
ownerRoutes.post('/signup', signup);
ownerRoutes.post('/logout', logout);
ownerRoutes.get('/me', requireOwner, getMe);
