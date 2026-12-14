<?php require_once __DIR__.'/../bootstrap.php';
$d=$_GET; $where=[];$params=[]; $search=clean_string($d['search']??'',120);$genre=clean_string($d['genre']??'',80);$year=(int)($d['year']??0);$sort=$d['sort']??'rating';
if($search!==''){ $where[]='(m.title ILIKE ? OR m.genre ILIKE ? OR m.director ILIKE ? OR m.cast_list ILIKE ?)'; $q="%$search%"; array_push($params,$q,$q,$q,$q); }
if($genre!==''){ $where[]='m.genre ILIKE ?';$params[]="%$genre%"; } if($year>0){$where[]='m.release_year=?';$params[]=$year;}
$order=['title'=>'m.title ASC','rating'=>'average_rating DESC, total_ratings DESC, m.title ASC','newest'=>'m.release_year DESC,m.title ASC','oldest'=>'m.release_year ASC,m.title ASC'][$sort]??'average_rating DESC,total_ratings DESC,m.title ASC';
$limit=min(max((int)($d['limit']??12),1),100); $whereSql=$where?'WHERE '.implode(' AND ',$where):''; if(!empty($d['trending'])){$where[]='m.trending = TRUE';$whereSql='WHERE '.implode(' AND ',$where);}

$page=max((int)($d['page']??1),1);
$offset=($page-1)*$limit;

// Count total matching movies for pagination
$countSql="SELECT COUNT(*) FROM movies m $whereSql";
$cs=db()->prepare($countSql);$cs->execute($params);$totalCount=(int)$cs->fetchColumn();
$totalPages=max((int)ceil($totalCount/$limit),1);
if($page>$totalPages)$page=$totalPages;
$offset=($page-1)*$limit;

$sql="SELECT m.*,COALESCE(ROUND(AVG(r.rating)::numeric,1),0) average_rating,COUNT(r.review_id) total_ratings FROM movies m LEFT JOIN reviews r ON r.movie_id=m.movie_id $whereSql GROUP BY m.movie_id ORDER BY $order LIMIT $limit OFFSET $offset";
$s=db()->prepare($sql);$s->execute($params);$movies=array_map('normalize_movie',$s->fetchAll());
$genres=db()->query("SELECT DISTINCT genre FROM movies ORDER BY genre")->fetchAll(PDO::FETCH_COLUMN);$years=array_map('intval',db()->query("SELECT DISTINCT release_year FROM movies ORDER BY release_year DESC")->fetchAll(PDO::FETCH_COLUMN));
$u=$_SESSION['user']['user_id']??null;if($u && $movies){$ids=array_column($movies,'movie_id');$ph=implode(',',array_fill(0,count($ids),'?'));$p=$ids;$p[]=$u;$q=db()->prepare("SELECT movie_id FROM watchlist WHERE movie_id IN($ph) AND user_id=?");$q->execute($p);$wl=array_flip(array_map('intval',$q->fetchAll(PDO::FETCH_COLUMN)));$q=db()->prepare("SELECT movie_id,rating FROM reviews WHERE movie_id IN($ph) AND user_id=?");$q->execute($p);$ratings=[];foreach($q->fetchAll() as $r)$ratings[(int)$r['movie_id']]=(float)$r['rating'];foreach($movies as &$m){$m['in_watchlist']=isset($wl[$m['movie_id']]);$m['my_rating']=$ratings[$m['movie_id']]??null;}}
json_response(['success'=>true,'movies'=>$movies,'genres'=>$genres,'years'=>$years,'total_count'=>$totalCount,'page'=>$page,'per_page'=>$limit,'total_pages'=>$totalPages]);
