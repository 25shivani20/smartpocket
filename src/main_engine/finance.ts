export const categories = ['Food', 'Shopping', 'Travel', 'Bills', 'Healthcare', 'Other'] as const;
export type Category = typeof categories[number];
export type Account = { id: string; bank_name: string; nickname: string; last_four: string; opening_balance: number };
export type Transaction = { id: string; account_id: string; amount: number; merchant: string; category: Category; transaction_type: 'income'|'expense'; transaction_date: string; status: string; reference?: string|null };
export type Budget = { category: Category; monthly_limit: number; month: string };
export type Message = { id: string; message_content: string; status: string; reason: string; amount: number|null; merchant: string|null; account_id: string; fingerprint?: string; reference?: string|null };
export type Recurring = {id: string; description: string; amount: number; next_due_date: string; frequency: string};
export type Dataset = { profile: { display_name: string; monthly_income: number; preferences?: Record<string, boolean|string|number|null> }; accounts: Account[]; transactions: Transaction[]; budgets: Budget[]; messages: Message[]; recurring: Recurring[]; notifications: {id: string;title: string;message: string;is_read: boolean}[] };
export const money = (value: number) => new Intl.NumberFormat('en-IN', {style: 'currency',currency: 'INR',maximumFractionDigits: 0}).format(value);
export const monthKey = (date = new Date()) => date.toISOString().slice(0,7);
export const today = () => new Date().toISOString().slice(0,10);
export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export function summarize(dataset: Dataset, month: string) {
 const tx = dataset.transactions.filter(t=>t.transaction_date.startsWith(month));
 const income = roundMoney(tx.filter(t=>t.transaction_type==='income').reduce((s,t)=>s+Number(t.amount),0));
 const expense = roundMoney(tx.filter(t=>t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount),0));
 const balance = roundMoney(dataset.accounts.reduce((s,a)=>s+Number(a.opening_balance),0)+dataset.transactions.reduce((s,t)=>s+(t.transaction_type==='income'?1:-1)*Number(t.amount),0));
 const spending = categories.map(category=>({category,amount:roundMoney(tx.filter(t=>t.category===category&&t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount),0))}));
 const budgets = categories.map(category=>{const limit=Number(dataset.budgets.find(b=>b.category===category&&b.month===month)?.monthly_limit??0);const spent=spending.find(s=>s.category===category)?.amount??0;return {category,limit,spent,percent:limit>0?spent/limit*100:0};});
 const allocated=budgets.reduce((s,b)=>s+b.limit,0);
 return {income,expense,balance,savings:roundMoney(income-expense),spending,budgets,allocated,percent:allocated>0?expense/allocated*100:0};
}
export function budgetStatus(percent: number) {return percent>100?'exceeded':percent>=100?'limit':percent>=80?'warning':'healthy';}
export function categorize(text: string): Category {
 if (/swiggy|zomato|restaurant|grocery|fresh|dining|food/i.test(text)) return 'Food';
 if (/amazon|myntra|flipkart|shopping/i.test(text)) return 'Shopping';
 if (/uber|ola|train|travel|flight|metro/i.test(text)) return 'Travel';
 if (/rent|electric|bill|netflix|internet/i.test(text)) return 'Bills';
 if (/apollo|pharma|hospital|medical/i.test(text)) return 'Healthcare';
 return 'Other';
}
export function parseMessage(text: string, fallbackDate: string) {
 const amountMatch=text.match(/(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
 const amount=amountMatch?.[1]?Number(amountMatch[1].replaceAll(',','')):null;
 const merchant=text.match(/(?:at|to|from)\s+([A-Za-z][A-Za-z0-9 &._-]*?)(?=\s+(?:on|using|via|ref|a\/c|account|bal|avl)|[.;]|$)/i)?.[1]?.trim()??'Imported transaction';
 const reference=text.match(/(?:ref(?:erence)?(?:\s*(?:no|id))?\.?|UTR|txn(?:\s*id)?)\s*[:#-]?\s*([A-Za-z0-9]{6,})/i)?.[1]??null;
 const iso=text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
 const local=text.match(/\b(\d{2})[-/](\d{2})[-/](\d{4})\b/);
 const candidate=iso??(local?`${local[3]}-${local[2]}-${local[1]}`:fallbackDate);
 const validDate=!Number.isNaN(Date.parse(candidate))&&new Date(candidate).toISOString().slice(0,10)===candidate;
 const date=validDate?candidate:fallbackDate;
 const suspicious=/\b(?:share|send|enter|provide|verify|confirm)\b.{0,50}\b(?:otp|pin|password|cvv)\b|https?:\/\/|urgent.{0,50}(?:block|suspend)|(?:win|won).{0,20}(?:prize|lottery)/i.test(text);
 const type: 'income'|'expense'=/credited|received|deposit/i.test(text)?'income':'expense';
 return {amount,merchant,reference,transaction_date:date,transaction_type:type,category:categorize(merchant),status:suspicious?'suspicious':'pending',reason:suspicious?'Contains a link, credential request or unusual urgency. Review independently with your bank.':amount?'Extracted from a message; no independent bank verification. Confirm before adding to your records.':'No valid transaction amount found. Manual review required.'};
}
export function isDuplicate(text: string, reference: string|null, previous: {message_content: string;reference?: string|null}[]) {const normalized=text.trim().replace(/\s+/g,' ');return previous.some(p=>p.message_content.trim().replace(/\s+/g,' ')===normalized||(reference!==null&&p.reference===reference));}
export function forecast(dataset: Dataset, date = new Date()) {
 const month=monthKey(date);const summary=summarize(dataset,month);const days=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
 const elapsed=date.getDate();const daily=summary.expense/Math.max(elapsed,1);
 const known=dataset.recurring.filter(r=>r.next_due_date>=today()&&r.next_due_date.startsWith(month)).reduce((s,r)=>s+Number(r.amount),0);
 return {balance:summary.balance,estimated:roundMoney(summary.balance-daily*(days-elapsed)-known),daily,known,daysRemaining:days-elapsed};
}
export function simulate(balance: number, income: number, bills: number, kind: string, value: number) {
 if(!Number.isFinite(value)||value<0) throw new Error('Enter a valid non-negative value.');
 if((kind==='reduced'||kind==='bills')&&value>100) throw new Error('Enter a percentage between 0 and 100.');
 const impact=kind==='salary'?value:kind==='reduced'?income*value/100:kind==='bills'?bills*value/100:value;
 return {impact:roundMoney(impact),balance:roundMoney(balance-impact)};
}
