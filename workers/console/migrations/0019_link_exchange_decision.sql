ALTER TABLE link_exchange_requests ADD COLUMN decision TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE link_exchange_requests ADD COLUMN decision_note TEXT;
UPDATE link_exchange_requests SET decision = 'accepted' WHERE handled_at IS NOT NULL AND decision = 'pending';
