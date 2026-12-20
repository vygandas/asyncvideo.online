DELETE FROM socket_tickets t USING users u
 WHERE t.owner=u.id AND NOT u.disabled AND t.expires>now() AND t.digest=$1 RETURNING u.id,u.admin AS "isAdmin"
