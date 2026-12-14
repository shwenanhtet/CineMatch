<?php require_once __DIR__.'/../bootstrap.php';
$u=$_SESSION['user']??null; if($u){$s=db()->prepare('SELECT user_id,username,email,role,is_banned,created_at FROM users WHERE user_id=?');$s->execute([(int)$u['user_id']]);$u=$s->fetch()?:null;if($u){$u['user_id']=(int)$u['user_id'];$u['is_banned']=to_bool($u['is_banned']); if($u['is_banned']) {$u=null;$_SESSION=[];}}}
json_response(['success'=>true,'user'=>$u]);
