import { createFileRoute } from '@tanstack/react-router';
import { FinanceApp } from '@/frontend/FinanceApp';
import { BudgetPlanner } from '@/frontend/BudgetPlanner';
import { demoOptions } from '@/frontend/FinanceContext';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/budget')({head:()=>financeHead('Budget Planner','Plan monthly income, allocate category budgets and track your spending limits with SmartPocket.'),loader:({context})=>context.queryClient.ensureQueryData(demoOptions),component:()=> <FinanceApp page="budget"><BudgetPlanner/></FinanceApp>});
