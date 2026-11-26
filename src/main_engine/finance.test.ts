import { describe,it,expect } from 'vitest';
import { budgetStatus,parseMessage,isDuplicate,simulate,summarize,type Dataset } from './finance';
const data:Dataset={profile:{display_name:'Test',monthly_income:75000},accounts:[{id:'a',bank_name:'Bank',nickname:'Checking',last_four:'1234',opening_balance:10000}],transactions:[{id:'t1',account_id:'a',amount:2000,merchant:'Salary',category:'Other',transaction_type:'income',transaction_date:'2026-11-01',status:'manual'},{id:'t2',account_id:'a',amount:485,merchant:'Swiggy',category:'Food',transaction_type:'expense',transaction_date:'2026-11-02',status:'manual'}],budgets:[{category:'Food',monthly_limit:1000,month:'2026-11'}],messages:[],recurring:[],notifications:[]};
describe('SmartPocket financial rules',()=>{
 it('warns at exactly 80% utilisation',()=>{expect(budgetStatus(79.99)).toBe('healthy');expect(budgetStatus(80)).toBe('warning');});
 it('reaches the limit at exactly 100% utilisation',()=>{expect(budgetStatus(100)).toBe('limit');expect(budgetStatus(100.01)).toBe('exceeded');});
 it('does not treat equal amounts and dates as duplicates',()=>{expect(isDuplicate('Rs 485 debited at Swiggy on 2026-11-02 ref ABC123', 'ABC123',[{message_content:'Rs 485 debited at Cafe on 2026-11-02 ref XYZ123',reference:'XYZ123'}])).toBe(false)});
 it('detects the same transaction reference as duplicate',()=>{expect(isDuplicate('Different SMS wording','ABC123',[{message_content:'Original wording',reference:'ABC123'}])).toBe(true)});
 it('detects the exact imported message as duplicate',()=>{expect(isDuplicate('Rs 485 debited',null,[{message_content:'Rs 485 debited'}])).toBe(true)});
 it('never marks a message as verified based on sender or wording',()=>{expect(parseMessage('HDFCBK: Rs 485 debited at Swiggy on 2026-11-02','2026-11-02').status).toBe('pending')});
 it('flags credential requests as suspicious',()=>{expect(parseMessage('Rs 485 debited. Share your OTP to verify.','2026-11-02').status).toBe('suspicious')});
 it('keeps income, expenses, savings and account balance accurate',()=>{const s=summarize(data,'2026-11');expect(s.income).toBe(2000);expect(s.expense).toBe(485);expect(s.savings).toBe(1515);expect(s.balance).toBe(11515)});
 it('extracts rupee amounts and dates without AI arithmetic',()=>{const m=parseMessage('INR 2,499.50 debited at Amazon on 25/11/2026 ref ABC123456','2026-11-01');expect(m.amount).toBe(2499.5);expect(m.transaction_date).toBe('2026-11-25')});
 it('calculates unexpected expenses deterministically',()=>{expect(simulate(10000,75000,2000,'unexpected',2500)).toEqual({impact:2500,balance:7500})});
 it('calculates reduced income deterministically',()=>{expect(simulate(10000,75000,2000,'reduced',20)).toEqual({impact:15000,balance:-5000})});
 it('calculates increased bills deterministically',()=>{expect(simulate(10000,75000,2000,'bills',20)).toEqual({impact:400,balance:9600})});
 it('calculates delayed salary using the entered amount',()=>{expect(simulate(10000,75000,2000,'salary',5000)).toEqual({impact:5000,balance:5000})});
});
