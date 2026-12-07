import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true}});
try{
 const {default:Dashboard}=await server.ssrLoadModule('/src/modules/projects/components/DepartmentSpendingDashboard.tsx');
 const project=(id,department,budget)=>({id,department,name:id,owner:'ครู',fiscalYear:2570,activities:[{id:'a',name:'กิจกรรม',allocations:[{id:'f',category:'เงินรายหัว',budget}]}]});
 const expense=(projectId,amount)=>({id:`pexp_${projectId}_a_1`,amount});
 const html=renderToStaticMarkup(React.createElement(Dashboard,{projects:[project('one','วิชาการ',1000),project('two','วิชาการ',1000),project('three','บริหาร',0),project('four','อื่น',100)],expenses:[expense('one',250),expense('two',250),expense('four',150),expense('outside',99999)]}));
 assert.ok(html.includes('วิชาการ ใช้จ่าย 25.0%'));assert.ok(html.includes('500.00 บาท'));assert.ok(html.includes('2 โครงการ'));assert.ok(html.includes('บริหาร ยังไม่มีวงเงินตามแผน'));assert.ok(html.includes('อื่น ใช้จ่าย 150.0%'));assert.ok(html.includes('เกินแผน'));assert.ok(!html.includes('99,999'));
 console.log('PASS department aggregation, actual/planned percentage, zero budget, overspending, unrelated expenses excluded');
}finally{await server.close();}
