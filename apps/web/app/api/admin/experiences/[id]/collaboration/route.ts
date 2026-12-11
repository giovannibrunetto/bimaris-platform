import { NextResponse } from "next/server";
import { idOrSlug } from "@/lib/id-or-slug";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";

const one=<T,>(value:T|T[]|null|undefined):T|null=>Array.isArray(value)?(value[0]??null):(value??null);
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 if(!(await isAuthorizedAdmin()))return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;const db=createServiceClient();if(!db)return NextResponse.json({error:"Supabase non configurato"},{status:500});
 const {data:experience}=await db.from("experiences").select("id").eq(idOrSlug(id)?.column ?? "id", idOrSlug(id)?.value ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
 if(!experience)return NextResponse.json({participants:[]});
 const {data,error}=await db.from("experience_operators").select("operator_id,role,activity_label,approval_status,approved_at,operator:operators!experience_operators_operator_id_fkey(name)").eq("experience_id",experience.id).order("created_at");
 if(error){console.error("Admin collaboration load failed",error);return NextResponse.json({error:"Impossibile caricare la collaborazione"},{status:500})}
 const participants=(data??[]).map((row:any)=>({operator_id:row.operator_id,name:one(row.operator)?.name??"Operatore",role:row.role,activity_label:row.activity_label,approval_status:row.approval_status,approved_at:row.approved_at}));
 return NextResponse.json({participants},{headers:{"Cache-Control":"no-store"}});
}
