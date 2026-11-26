import { createFileRoute } from '@tanstack/react-router';
import { FinanceApp } from '@/frontend/FinanceApp';
import { Insights } from '@/frontend/Insights';
import { demoOptions } from '@/frontend/FinanceContext';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/insights')({head:()=>financeHead('Financial Insights','Explore spending patterns, estimated cashflow and unexpected financial scenarios in SmartPocket.'),loader:({context})=>context.queryClient.ensureQueryData(demoOptions),component:()=> <FinanceApp page="insights"><Insights/></FinanceApp>});
