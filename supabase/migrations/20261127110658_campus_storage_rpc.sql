-- Private store for the server-side campus adapter. One row per encoded entity.
CREATE TABLE tq_campus.sections (
    space text NOT NULL CHECK (space <> ''),
    section text NOT NULL CHECK (section <> ''),
    revision bigint NOT NULL DEFAULT 0,
    votes bigint NOT NULL DEFAULT 0,
    PRIMARY KEY (space, section)
);

CREATE TABLE tq_campus.records (
    space text NOT NULL,
    section text NOT NULL,
    kind text NOT NULL,
    parent text NOT NULL,
    id text NOT NULL,
    pos integer NOT NULL CHECK (pos >= 0),
    payload jsonb NOT NULL,
    PRIMARY KEY (space, section, kind, parent, id),
    FOREIGN KEY (space, section) REFERENCES tq_campus.sections
);

CREATE TABLE tq_campus.imports (
    space text PRIMARY KEY,
    fingerprint text NOT NULL
);

ALTER TABLE tq_campus.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE tq_campus.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE tq_campus.imports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE tq_campus.sections, tq_campus.records, tq_campus.imports FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA tq_campus TO service_role;
GRANT SELECT, INSERT, UPDATE ON tq_campus.sections TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON tq_campus.records TO service_role;
GRANT SELECT, INSERT ON tq_campus.imports TO service_role;

-- A single statement gives both counters and rows the same database snapshot.
CREATE FUNCTION public.tq_read(p_space text, p_section text, p_room text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT jsonb_build_object('revision', s.revision, 'votes', s.votes, 'rows', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
            'kind', r.kind, 'parent', r.parent, 'id', r.id, 'pos', r.pos, 'payload', r.payload
        )), '[]'::jsonb)
        FROM tq_campus.records r
        WHERE (r.space,r.section) = (s.space,s.section) AND (
            p_room IS NULL OR r.kind = 'header' OR (r.kind = 'rooms' AND r.id = p_room)
            OR r.parent = p_room
        )
    ))
    FROM tq_campus.sections s WHERE (s.space,s.section) = (p_space,p_section);
$$;

CREATE FUNCTION public.tq_commit(p_space text, p_section text, p_room text, p_revision bigint,
    p_votes bigint, p_changes jsonb, p_removed jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    current_section tq_campus.sections%ROWTYPE;
BEGIN
    -- Ordinary writers can share the space while a full import needs exclusive access.
    PERFORM pg_advisory_xact_lock_shared(hashtextextended('tq_campus:' || p_space, 0));
    IF p_revision = 0 AND p_votes = 0 THEN
        INSERT INTO tq_campus.sections (space,section) VALUES (p_space,p_section)
        ON CONFLICT DO NOTHING;
    END IF;
    SELECT * INTO current_section FROM tq_campus.sections
        WHERE (space,section) = (p_space,p_section) FOR UPDATE;
    IF NOT FOUND OR current_section.revision IS DISTINCT FROM p_revision
        OR current_section.votes IS DISTINCT FROM p_votes THEN
        RETURN false;
    END IF;
    IF jsonb_typeof(p_changes) IS DISTINCT FROM 'array' OR jsonb_typeof(p_removed) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Expected arrays of record changes' USING ERRCODE='22023';
    END IF;
    IF p_room IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_changes || p_removed) AS x(row_data)
        WHERE NOT (row_data->>'parent' = p_room OR
            (row_data->>'kind' = 'rooms' AND row_data->>'id' = p_room))
    ) THEN
        RAISE EXCEPTION 'Changes outside the requested room' USING ERRCODE='22023';
    END IF;
    DELETE FROM tq_campus.records r USING jsonb_to_recordset(p_removed) AS d(kind text,parent text,id text)
        WHERE (r.space,r.section,r.kind,r.parent,r.id) = (p_space,p_section,d.kind,d.parent,d.id);
    INSERT INTO tq_campus.records (space,section,kind,parent,id,pos,payload)
        SELECT p_space,p_section,x.kind,x.parent,x.id,x.pos,x.payload
        FROM jsonb_to_recordset(p_changes) AS x(kind text,parent text,id text,pos integer,payload jsonb)
        ON CONFLICT (space,section,kind,parent,id) DO UPDATE
        SET pos = excluded.pos, payload = excluded.payload;
    IF NOT EXISTS (SELECT FROM tq_campus.records WHERE
        (space,section,kind,parent,id) = (p_space,p_section,'header','','')) THEN
        RAISE EXCEPTION 'Missing section header' USING ERRCODE='22023';
    END IF;
    IF p_changes <> '[]'::jsonb OR p_removed <> '[]'::jsonb THEN
        UPDATE tq_campus.sections SET revision = revision + 1
            WHERE (space,section) = (p_space,p_section);
    END IF;
    RETURN true;
END;
$$;

-- Votes are independent of other votes but serialize with the host closing a question.
CREATE FUNCTION public.tq_vote(p_space text, p_section text, p_revision bigint, p_answer jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    room_id text := p_answer->>'parent';
    answer jsonb := p_answer #> '{payload,answer}';
    player_id text := answer->>'playerId';
    round_idx integer := (p_answer #>> '{payload,round}')::integer;
    answer_id text := format('[%s,%s]', round_idx, to_jsonb(player_id)::text);
    room_data jsonb;
    previous jsonb;
    current_revision bigint;
    ordinal integer;
BEGIN
    IF p_section NOT IN ('game','game-rehearsals') OR p_answer->>'kind' IS DISTINCT FROM 'answers'
        OR round_idx IS NULL OR round_idx < 0 OR player_id IS NULL OR room_id IS NULL
        OR p_answer->>'id' IS DISTINCT FROM answer_id THEN
        RAISE EXCEPTION 'Invalid vote' USING ERRCODE='22023';
    END IF;
    SELECT revision INTO current_revision FROM tq_campus.sections
        WHERE (space,section) = (p_space,p_section) FOR UPDATE;
    IF NOT FOUND OR current_revision IS DISTINCT FROM p_revision THEN RETURN 'retry'; END IF;
    SELECT payload INTO previous FROM tq_campus.records
        WHERE (space,section,kind,parent,id) = (p_space,p_section,'answers',room_id,answer_id);
    IF FOUND THEN
        IF previous #> '{answer,optionIndex}' = answer->'optionIndex' THEN RETURN 'duplicate'; END IF;
        RETURN 'conflict';
    END IF;
    SELECT payload INTO room_data FROM tq_campus.records
        WHERE (space,section,kind,parent,id) = (p_space,p_section,'rooms','',room_id);
    IF NOT FOUND OR (room_data->>'phase') IS DISTINCT FROM 'question'
        OR (room_data->>'questionIndex')::integer IS DISTINCT FROM round_idx
        OR coalesce((room_data->>'deadline')::bigint,0) <= extract(epoch FROM clock_timestamp())*1000
        OR NOT EXISTS (SELECT FROM tq_campus.records WHERE
            (space,section,kind,parent,id) = (p_space,p_section,'players',room_id,player_id)) THEN
        RETURN 'closed';
    END IF;
    SELECT coalesce(max(pos)+1,0) INTO ordinal FROM tq_campus.records WHERE
        (space,section,kind,parent) = (p_space,p_section,'answers',room_id)
        AND (payload->>'round')::integer = round_idx;
    INSERT INTO tq_campus.records (space,section,kind,parent,id,pos,payload)
        VALUES (p_space,p_section,'answers',room_id,answer_id,ordinal,p_answer->'payload');
    UPDATE tq_campus.sections SET votes = votes+1 WHERE (space,section) = (p_space,p_section);
    RETURN 'accepted';
END;
$$;

CREATE FUNCTION public.tq_actor(p_space text, p_section text, p_token text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT jsonb_build_object('session',l.payload, 'account',a.payload - 'hash', 'person',p.payload)
    FROM tq_campus.records l
    JOIN tq_campus.records a ON (a.space,a.section,a.kind,a.parent,a.id) =
        (l.space,l.section,'accounts','',l.payload->>'email')
    LEFT JOIN tq_campus.records p ON (p.space,p.section,p.kind,p.parent,p.id) =
        (l.space,'training','people','',a.payload->>'id')
    WHERE (l.space,l.section,l.kind,l.parent,l.id) = (p_space,p_section,'logins','',p_token)
        AND p_section IN ('auth-demo-v1','auth-v1')
        AND (l.payload->>'until')::bigint > extract(epoch FROM statement_timestamp())*1000
        AND (a.payload->>'role' = 'admin' OR (a.payload->>'role' = 'employee'
            AND p.payload IS NOT NULL AND coalesce((p.payload->>'active')::boolean, true)
            AND lower(trim(p.payload->>'email')) = a.id))
        AND (l.payload->>'accountId' IS NULL OR l.payload->>'accountId' = a.payload->>'id');
$$;

-- Import once into an empty space, atomically. The encoded sections are keyed by name.
CREATE FUNCTION public.tq_import(p_space text, p_fingerprint text, p_sections jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    previous text;
    entry record;
BEGIN
    IF nullif(p_fingerprint,'') IS NULL OR jsonb_typeof(p_sections) IS DISTINCT FROM 'object'
        OR p_sections = '{}'::jsonb THEN
        RAISE EXCEPTION 'Invalid campus import' USING ERRCODE='22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('tq_campus:' || p_space, 0));
    SELECT fingerprint INTO previous FROM tq_campus.imports WHERE space = p_space;
    IF previous = p_fingerprint THEN RETURN 'already_imported'; END IF;
    IF FOUND OR EXISTS (SELECT FROM tq_campus.sections WHERE space = p_space) THEN
        RAISE EXCEPTION 'The destination space already contains data';
    END IF;
    FOR entry IN SELECT key, value FROM jsonb_each(p_sections) LOOP
        PERFORM public.tq_commit(p_space,entry.key,NULL,0,0,entry.value,'[]'::jsonb);
    END LOOP;
    INSERT INTO tq_campus.imports (space,fingerprint) VALUES (p_space,p_fingerprint);
    RETURN 'imported';
END;
$$;

REVOKE ALL ON FUNCTION public.tq_read(text,text,text),
    public.tq_commit(text,text,text,bigint,bigint,jsonb,jsonb), public.tq_vote(text,text,bigint,jsonb),
    public.tq_actor(text,text,text), public.tq_import(text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tq_read(text,text,text),
    public.tq_commit(text,text,text,bigint,bigint,jsonb,jsonb), public.tq_vote(text,text,bigint,jsonb),
    public.tq_actor(text,text,text), public.tq_import(text,text,jsonb) TO service_role;
NOTIFY pgrst, 'reload schema';
