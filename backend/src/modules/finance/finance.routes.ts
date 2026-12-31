import { Router } from 'express';
import { addExpense, deleteExpense, getCosts, getReport } from './finance.controller';

/** /api/admin/profit: only used inside the admin routes, after the login check */
export const adminFinanceRoutes = Router();

adminFinanceRoutes.get('/', getReport);
adminFinanceRoutes.get('/costs', getCosts);
adminFinanceRoutes.post('/expenses', addExpense);
adminFinanceRoutes.delete('/expenses/:id', deleteExpense);
