import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/frontend/AuthPage';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/auth')({head:()=>financeHead('Sign in','Sign in or create your SmartPocket account to manage your finances privately.'),component:AuthPage});
