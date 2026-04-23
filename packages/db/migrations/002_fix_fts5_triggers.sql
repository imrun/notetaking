-- Fix FTS5 delete-row syntax:
-- For FTS5, delete is performed by inserting only (table_name, rowid) with 'delete'.

DROP TRIGGER IF EXISTS meetings_au;
CREATE TRIGGER IF NOT EXISTS meetings_au AFTER UPDATE ON meetings BEGIN
  INSERT INTO meeting_fts(meeting_fts, rowid) VALUES('delete', old.rowid);
  INSERT INTO meeting_fts(rowid, title, rough_notes_md, enhanced_notes_md, meeting_id)
  VALUES (new.rowid, new.title, new.rough_notes_md, COALESCE(new.enhanced_notes_md,''), new.id);
END;

DROP TRIGGER IF EXISTS meetings_ad;
CREATE TRIGGER IF NOT EXISTS meetings_ad AFTER DELETE ON meetings BEGIN
  INSERT INTO meeting_fts(meeting_fts, rowid) VALUES('delete', old.rowid);
END;

DROP TRIGGER IF EXISTS transcript_segments_au;
CREATE TRIGGER IF NOT EXISTS transcript_segments_au AFTER UPDATE ON transcript_segments BEGIN
  INSERT INTO transcript_fts(transcript_fts, rowid) VALUES('delete', old.rowid);
  INSERT INTO transcript_fts(rowid, text, meeting_id, segment_id)
  SELECT new.rowid, new.text, t.meeting_id, new.id FROM transcripts t WHERE t.id = new.transcript_id;
END;

DROP TRIGGER IF EXISTS transcript_segments_ad;
CREATE TRIGGER IF NOT EXISTS transcript_segments_ad AFTER DELETE ON transcript_segments BEGIN
  INSERT INTO transcript_fts(transcript_fts, rowid) VALUES('delete', old.rowid);
END;

