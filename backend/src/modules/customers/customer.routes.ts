import { Router } from 'express';
import { join, login, logout, requestOtp } from './customer.controller';

export const customerRoutes = Router();

customerRoutes.post('/join', join);
customerRoutes.post('/otp', requestOtp);
customerRoutes.post('/login', login);
customerRoutes.post('/logout', logout);
