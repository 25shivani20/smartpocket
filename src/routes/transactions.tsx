import { createFileRoute } from '@tanstack/react-router';
import { FinanceApp } from '@/frontend/FinanceApp';
import { Transactions } from '@/frontend/Transactions';
import { demoOptions } from '@/frontend/FinanceContext';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/transactions')({head:()=>financeHead('Transactions & Message Shield','Manage your transactions, import SMS messages and review suspicious or duplicate messages with SmartPocket.'),loader:({context})=>context.queryClient.ensureQueryData(demoOptions),component:()=> <FinanceApp page="transactions"><Transactions/></FinanceApp>});
