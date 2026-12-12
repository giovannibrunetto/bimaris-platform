import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import { parseCoordinates } from "../app/area-operatore/coordinates.ts";

test("coordinate manuali, decimali italiani e limiti",()=>{
 assert.deepEqual(parseCoordinates("38,1938","15.554"),{latitude:"38.1938",longitude:"15.554"});
 for(const pair of [["","0"],["NaN","1"],["1e2","0"],["91","1"],["1","-181"]])
  assert.equal(parseCoordinates(...pair),null);
});

test("preview silenziosa e trasporto simulato senza rete",async()=>{
 const source=readFileSync(new URL("../lib/bimaris-mail.ts",import.meta.url),"utf8");
 const code=stripTypeScriptTypes(source.replace(/^import .*$/gm,"").replace("export async function","async function"));
 const env={VERCEL_ENV:"preview",BIMARIS_SMTP_USER:"qa@example.invalid",BIMARIS_SMTP_PASSWORD:randomUUID()};
 const calls=[];
 let closed=0;
 const nodemailer={createTransport:()=>({
  async sendMail(mail){calls.push(mail);return {accepted:calls.length===1?[mail.to]:[]}},
  close(){closed++}
 })};
 const send=runInNewContext(code+"\nsendBimarisMail",{process:{env},nodemailer});
 const input={to:"partner@example.invalid",subject:"QA",html:"<p>QA</p>",text:"QA",replyTo:"qa@example.invalid"};
 for(const flag of [undefined,"false","0"]){
  env.BIMARIS_MAIL_ON_PREVIEW=flag;
  assert.equal((await send(input)).reason,"not-configured");
 }
 assert.equal(calls.length,0);
 env.BIMARIS_MAIL_ON_PREVIEW="1";
 assert.equal((await send(input)).via,"smtp");
 for(const key of Object.keys(input))assert.equal(calls[0][key],input[key]);
 assert.equal((await send(input)).reason,"provider-error");
 assert.equal(closed,2);
});
