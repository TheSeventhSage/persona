-- Run once on existing databases
ALTER TABLE milestones ADD COLUMN planned_time TIME NULL AFTER min_unit;
