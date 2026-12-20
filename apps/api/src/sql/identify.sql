SELECT u.id,u.email,u.admin,u.disabled FROM credentials c JOIN users u ON u.id=c.owner
 WHERE digest=$1 AND NOT disabled AND (name IS NOT NULL)=$2 AND (expires IS NULL OR expires>now())
