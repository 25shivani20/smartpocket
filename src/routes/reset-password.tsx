import { createFileRoute } from '@tanstack/react-router';
import { ResetPassword } from '@/frontend/AuthPage';
import { financeHead } from '@/lib/metadata';
export const Route=createFileRoute('/reset-password')({head:()=>financeHead('Reset your password','Securely update your SmartPocket password using your recovery link.'),component:ResetPassword});
