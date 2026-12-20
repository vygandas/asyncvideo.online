INSERT INTO plays(video,session,seconds) VALUES($1,$2,$3)
    ON CONFLICT (video,session) DO UPDATE SET seconds=greatest(plays.seconds,excluded.seconds)
