ALTER TABLE issues ADD COLUMN delivery TEXT NOT NULL DEFAULT 'stored'
 CHECK(delivery IN ('stored','accepted','activation','failed'));
