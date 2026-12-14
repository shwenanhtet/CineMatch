<?php require_once __DIR__.'/../bootstrap.php';
if ($_SERVER['REQUEST_METHOD']!=='POST') json_response(['success'=>false,'message'=>'Method not allowed.'],405);
$d=input(); $email=strtolower(clean_string($d['email']??'',120)); $password=(string)($d['password']??'');
$s=db()->prepare('SELECT user_id,username,email,password_hash,role,is_banned,created_at FROM users WHERE LOWER(email)=LOWER(?)'); $s->execute([$email]); $u=$s->fetch();
if(!$u || !password_verify($password,$u['password_hash'])) json_response(['success'=>false,'message'=>'Invalid email or password.'],401);
if(to_bool($u['is_banned'])) json_response(['success'=>false,'message'=>'Your account has been banned. Please contact an administrator.'],403);
unset($u['password_hash']); $u['user_id']=(int)$u['user_id']; $u['is_banned']=to_bool($u['is_banned']); $_SESSION['user']=$u; session_regenerate_id(true);
json_response(['success'=>true,'user'=>$u]);
