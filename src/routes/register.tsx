import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError, isValidEmailFormat } from "@/lib/api";

export const Route = createFileRoute("/register")({ component: RegisterPage, head:()=>({meta:[{title:"Register — CineMatch"}]}) });
function RegisterPage(){const nav=useNavigate();const [f,setF]=useState({username:"",email:"",password:"",confirm_password:""});const [pending,setPending]=useState(false);const [error,setError]=useState("");
const submit=async(e:React.FormEvent)=>{e.preventDefault();setError("");if(f.username.trim().length<2)return setError("Username must be at least 2 characters.");if(!isValidEmailFormat(f.email))return setError("Invalid email format.");if(f.password.length<6)return setError("Password must be at least six characters.");if(f.password!==f.confirm_password)return setError("Passwords do not match.");setPending(true);try{const r=await api.register(f);toast.success(r.message);void nav({to:"/login"});}catch(x){setError(x instanceof ApiError?x.message:"Registration failed.");}finally{setPending(false)}};
return <div className="mx-auto max-w-md px-4 py-16"><h1 className="text-4xl">Create your account</h1><p className="mt-1 text-sm text-muted-foreground">No email verification or OTP is used. Any valid email format is accepted.</p><form onSubmit={submit} className="mt-8 space-y-4 rounded-lg border border-border bg-card p-6">{[["username","Username","text"],["email","Email","email"],["password","Password","password"],["confirm_password","Confirm password","password"]].map(([k,l,t])=><div key={k}><Label htmlFor={k}>{l}</Label><Input id={k} type={t} value={f[k as keyof typeof f]} onChange={e=>setF({...f,[k]:e.target.value})} className="mt-1.5" /></div>)}{error&&<p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">{error}</p>}<Button className="w-full" disabled={pending}>{pending?"Creating account...":"Register"}</Button><p className="text-center text-sm text-muted-foreground">Already registered? <Link to="/login" className="text-primary underline">Login</Link></p></form></div>}
