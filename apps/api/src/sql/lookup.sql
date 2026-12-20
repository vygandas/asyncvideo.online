SELECT v.id,owner,title,access,v.password,duration,captions,v.created,attempt
 FROM videos v JOIN users u ON owner=u.id WHERE token=$1 AND NOT deleted AND NOT disabled AND status='ready'
