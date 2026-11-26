import { createFileRoute } from '@tanstack/react-router';
import { FinanceApp } from '@/frontend/FinanceApp';
import { Dashboard } from '@/frontend/Dashboard';
import { demoOptions } from '@/frontend/FinanceContext';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/')({head:()=>financeHead('Your financial dashboard','SmartPocket brings balances, spending, budgets and financial alerts into one clear personal finance dashboard.'),loader:({context})=>context.queryClient.ensureQueryData(demoOptions),component:()=> <FinanceApp page="dashboard"><Dashboard/></FinanceApp>});
