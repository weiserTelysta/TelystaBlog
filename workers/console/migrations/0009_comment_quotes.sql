ALTER TABLE comments ADD COLUMN quote_selector TEXT
 CHECK (quote_selector IS NULL OR json_valid(quote_selector));
