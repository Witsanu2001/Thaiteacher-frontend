import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
const server=await createServer({server:{middlewareMode:true}});
try{
 const {default:Author}=await server.ssrLoadModule('/src/shared/components/TransactionAuthorLine.tsx');
 const {ActorDisplayNamesContext}=await server.ssrLoadModule('/src/shared/ActorDisplayNames.ts');
 const render=(uid,names,viewAsUid)=>renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(ActorDisplayNamesContext.Provider,{value:names},React.createElement(Author,{entry:{createdBy:{uid,name:'Google Name',email:'example@example.test'},createdAt:'2026-12-07'},viewAsUid}))));
 const html=render('teacher',{teacher:'ครู ตัวอย่าง'});assert.ok(html.includes('ครู ตัวอย่าง'));assert.ok(!html.includes('Google Name'));
 const viewing=render('target',{admin:'ผู้ดูแล',target:'ครู ตัวอย่าง'},'target');assert.ok(viewing.includes('ครู ตัวอย่าง'));assert.ok(!viewing.includes('ผู้ดูแล'));
 const other=render('colleague',{teacher:'ครู ตัวอย่าง'});assert.ok(other.includes('Google Name'));assert.ok(!other.includes('ครู ตัวอย่าง'));
 console.log('PASS existing attribution resolves current app profile by UID, viewed profile matched correctly, unrelated actor name preserved');
}finally{await server.close();}
