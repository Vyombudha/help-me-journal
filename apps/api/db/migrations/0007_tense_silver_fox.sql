ALTER TABLE `chunks` ADD `content_hash` text NOT NULL;--> statement-breakpoint
ALTER TABLE `pages` ADD `last_indexed_hash` text DEFAULT '' NOT NULL;