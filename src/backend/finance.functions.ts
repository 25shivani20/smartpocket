import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import { categories, parseMessage, today, type Dataset } from '@/main_engine/finance';

export const getDemo = createServerFn({method:'GET'}).handler(async ():Promise<Dataset>=>{
 const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
 if(!url||!key) throw new Error('The finance service is not configured.');
 const client=createClient<Database>(url,key,{auth:{persistSession:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
 const {data,error}=await client.from('smartpocket_demo').select('dataset').single();
 if(error||!data?.dataset)throw new Error('Unable to load the demonstration.');
 return data.dataset as unknown as Dataset;
});
export const getFinance = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}):Promise<Dataset>=>{
 const c=context.supabase;
 async function rows<T>(request:PromiseLike<{data:T[]|null;error:{message:string}|null}>) {const r=await request;if(r.error)throw new Error('Unable to load your financial records.');return r.data??[];}
 // Explicit pagination prevents silently truncating account histories at the Data API cap.
 const transactions=[];for(let offset=0;;offset+=1000){const page=await rows(c.from('transactions').select('*').order('transaction_date',{ascending:false}).range(offset,offset+999));transactions.push(...page);if(page.length<1000)break;}
 const [profiles,accounts,budgets,messages,recurring,notifications]=await Promise.all([rows(c.from('profiles').select('*')),rows(c.from('bank_accounts').select('*')),rows(c.from('budgets').select('*')),rows(c.from('imported_messages').select('*').order('created_at',{ascending:false}).limit(200)),rows(c.from('recurring_expenses').select('*')),rows(c.from('notifications').select('*').order('created_at',{ascending:false}).limit(100))]);
 return {profile:profiles[0]??{display_name:'',monthly_income:0},accounts,transactions,budgets,messages,recurring,notifications} as Dataset;
});
const positive=z.number().finite().positive().max(1000000000);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Enter a valid date.');
const mutation=z.discriminatedUnion('action',[
 z.object({action:z.literal('transaction'),id:z.string().uuid().optional(),account_id:z.string().uuid(),amount:positive,merchant:z.string().trim().min(1).max(200),category:z.enum(categories),transaction_type:z.enum(['income','expense']),transaction_date:date}),
 z.object({action:z.literal('delete_transaction'),id:z.string().uuid()}),
 z.object({action:z.literal('account'),id:z.string().uuid().optional(),bank_name:z.string().trim().min(1).max(100),nickname:z.string().trim().min(1).max(100),last_four:z.string().regex(/^\d{4}$/),opening_balance:z.number().finite().min(0).max(1000000000)}),
 z.object({action:z.literal('delete_account'),id:z.string().uuid()}),
 z.object({action:z.literal('budgets'),month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),income:z.number().min(0).max(1000000000),limits:z.array(z.object({category:z.enum(categories),monthly_limit:z.number().min(0).max(1000000000)})).length(6)}),
 z.object({action:z.literal('profile'),display_name:z.string().trim().min(1).max(80),notifications:z.boolean()}),
 z.object({action:z.literal('message'),account_id:z.string().uuid(),text:z.string().trim().min(5).max(10000)}),
 z.object({action:z.literal('review'),id:z.string().uuid()}),
 z.object({action:z.literal('recurring'),description:z.string().trim().min(1).max(200),amount:positive,next_due_date:date}),
 z.object({action:z.literal('delete_recurring'),id:z.string().uuid()}),
 z.object({action:z.literal('read_notification'),id:z.string().uuid()})
]);
export type FinanceMutation=z.infer<typeof mutation>;
export const mutateFinance=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:FinanceMutation)=>mutation.parse(v)).handler(async ({data,context})=>{
 const c=context.supabase;const uid=context.userId;
 async function check(request:PromiseLike<{error:{message:string;code?:string}|null}>) {const r=await request;if(r.error)throw new Error(r.error.code==='23505'?'This reference or message has already been imported.':'Could not save this record. Please check the details.');}
 switch(data.action){
 case 'transaction': {const {action,id,...values}=data;if(id)await check(c.from('transactions').update(values).eq('id',id));else await check(c.from('transactions').insert({...values,user_id:uid,status:'manual'}));break;}
 case 'delete_transaction':await check(c.from('transactions').delete().eq('id',data.id));break;
 case 'account': {const {action,id,...values}=data;if(id)await check(c.from('bank_accounts').update(values).eq('id',id));else await check(c.from('bank_accounts').insert({...values,user_id:uid}));break;}
 case 'delete_account':await check(c.from('bank_accounts').delete().eq('id',data.id));break;
 case 'budgets':await check(c.from('budgets').upsert(data.limits.map(b=>({...b,user_id:uid,month:data.month})),{onConflict:'user_id,category,month'}));await check(c.from('profiles').update({monthly_income:data.income}).eq('id',uid));break;
 case 'profile':await check(c.from('profiles').update({display_name:data.display_name,preferences:{notifications:data.notifications}}).eq('id',uid));break;
 case 'message': {
 const parsed=parseMessage(data.text,today());
 const bytes=new TextEncoder().encode(data.text.trim().replace(/\s+/g,' '));const hash=await crypto.subtle.digest('SHA-256',bytes);const fingerprint=Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('');
 const {data:existing}=await c.from('imported_messages').select('id').eq('fingerprint',fingerprint).maybeSingle();
 let duplicate=Boolean(existing);
 if(parsed.reference){const {data:refs}=await c.from('imported_messages').select('id').eq('reference',parsed.reference).limit(1);const {data:tx}=await c.from('transactions').select('id').eq('reference',parsed.reference).limit(1);duplicate=duplicate||Boolean(refs?.length)||Boolean(tx?.length);}
 if(existing) return {message:'Duplicate message: this exact content has already been processed.',status:'duplicate'};
 await check(c.from('imported_messages').insert({...parsed,amount:parsed.amount&&parsed.amount>0?parsed.amount:null,account_id:data.account_id,user_id:uid,message_content:data.text,fingerprint,status:duplicate?'duplicate':parsed.status,reason:duplicate?'This transaction reference has already been imported.':parsed.reason}));
 return {message:duplicate?'Duplicate reference detected.':parsed.status==='suspicious'?'Message flagged for review.':'Message imported. Review before adding to transactions.',status:duplicate?'duplicate':parsed.status};
 }
 case 'review': {
 // One database transaction locks the message and inserts once; repeated approvals cannot double-count it.
 const {error}=await c.rpc('approve_smartpocket_message',{message_id:data.id});if(error)throw new Error('Unable to approve. Check the amount, or this message may already be recorded.');break;
 }
 case 'recurring':await check(c.from('recurring_expenses').insert({user_id:uid,description:data.description,amount:data.amount,next_due_date:data.next_due_date}));break;
 case 'delete_recurring':await check(c.from('recurring_expenses').delete().eq('id',data.id));break;
 case 'read_notification':await check(c.from('notifications').update({is_read:true}).eq('id',data.id));break;
 }
 return {message:'Saved successfully.',status:'saved'};
});
