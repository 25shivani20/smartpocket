import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useQuery, useSuspenseQuery, queryOptions, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { getDemo, getFinance, mutateFinance, type FinanceMutation } from '@/backend/finance.functions';
import { type Dataset } from '@/main_engine/finance';
import { toast } from 'sonner';
export const demoOptions=queryOptions({queryKey:['finance-demo'],queryFn:()=>getDemo(),staleTime:Infinity});
const AuthContext=createContext<{user:User|null;ready:boolean}>({user:null,ready:false});
export function AuthProvider({children}:{children:ReactNode}) {
 const [user,setUser]=useState<User|null>(null);const [ready,setReady]=useState(false);const router=useRouter();const qc=useQueryClient();
 useEffect(()=>{let active=true;supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setReady(true);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION'){setUser(session?.user??null);setReady(true);return;}if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;setUser(session?.user??null);setReady(true);router.invalidate();if(event!=='SIGNED_OUT')qc.invalidateQueries();});return()=>{active=false;subscription.unsubscribe();};},[router,qc]);
 return <AuthContext.Provider value={{user,ready}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
const FinanceContext=createContext<{dataset:Dataset;demo:boolean;save:(data:FinanceMutation)=>Promise<void>;pending:boolean;loading:boolean}>({dataset:{profile:{display_name:'',monthly_income:0},accounts:[],transactions:[],budgets:[],messages:[],recurring:[],notifications:[]},demo:true,save:async()=>{},pending:false,loading:false});
export function FinanceProvider({children}:{children:ReactNode}) {
 const {user,ready}=useAuth();const {data:demoData}=useSuspenseQuery(demoOptions);const qc=useQueryClient();const getOwn=useServerFn(getFinance);const mutate=useServerFn(mutateFinance);const [pending,setPending]=useState(false);
 const {data,error,isPending}=useQuery({queryKey:['finance',user?.id],queryFn:()=>getOwn(),enabled:ready&&Boolean(user)});
 async function save(input:FinanceMutation){if(!user){toast.info('Sign in to save your financial records.');throw new Error('Sign in to save your changes.');}setPending(true);try{const r=await mutate({data:input});await qc.invalidateQueries({queryKey:['finance',user.id]});toast.success(r.message);}catch(e){toast.error(e instanceof Error?e.message:'Could not save.');throw e;}finally{setPending(false);}}
 const empty:Dataset={profile:{display_name:user?.user_metadata?.['display_name']??'',monthly_income:0},accounts:[],transactions:[],budgets:[],messages:[],recurring:[],notifications:[]};
 return <FinanceContext.Provider value={{dataset:user?(data??empty):demoData,demo:!user,save,pending,loading:!ready||(Boolean(user)&&isPending)}}>{error?<div className="error-text p-5">Your records couldn’t load. Please refresh and try again.</div>:children}</FinanceContext.Provider>;
}
export const useFinance=()=>useContext(FinanceContext);
