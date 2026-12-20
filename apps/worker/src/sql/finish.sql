UPDATE videos SET status='ready',duration=$3,lease=null,purge_input=true
    WHERE id=$1 AND attempt=$2
