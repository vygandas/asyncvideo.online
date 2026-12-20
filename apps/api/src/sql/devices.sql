SELECT c.id,u.email,c.name,c.created FROM credentials c JOIN users u ON u.id=c.owner
   WHERE c.name IS NOT NULL AND ($1 OR c.owner=$2) ORDER BY created DESC
