ALTER TABLE `entry` ADD `parent_id` integer;
--> statement-breakpoint
ALTER TABLE `entry` ADD `weight` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX `entry_type_parent_idx` ON `entry` (`type`, `parent_id`);
--> statement-breakpoint
CREATE INDEX `entry_type_weight_idx` ON `entry` (`type`, `weight`);
--> statement-breakpoint
-- Best-effort: derive page hierarchy from page-tree taxonomy term assignments.
-- If a page is assigned to exactly one page-tree term, copy term weight.
-- If that term has a parent term and exactly one page is assigned to that parent term,
-- set parent_id to that page.
UPDATE `entry`
SET
  `weight` = COALESCE((
    SELECT t.`weight`
    FROM `term_assignment` ta
    JOIN `term` t ON t.`id` = ta.`term_id`
    JOIN `taxonomy` tx ON tx.`id` = t.`taxonomy_id` AND tx.`slug` = 'page-tree'
    WHERE ta.`entity_type` = `entry`.`type`
      AND ta.`entity_id` = CAST(`entry`.`id` AS TEXT)
      AND (
        SELECT COUNT(*)
        FROM `term_assignment` ta2
        JOIN `term` t2 ON t2.`id` = ta2.`term_id`
        WHERE ta2.`entity_type` = `entry`.`type`
          AND ta2.`entity_id` = CAST(`entry`.`id` AS TEXT)
          AND t2.`taxonomy_id` = tx.`id`
      ) = 1
    LIMIT 1
  ), 0),
  `parent_id` = (
    SELECT CAST(pa.`entity_id` AS INTEGER)
    FROM `term_assignment` ta
    JOIN `term` t ON t.`id` = ta.`term_id`
    JOIN `taxonomy` tx ON tx.`id` = t.`taxonomy_id` AND tx.`slug` = 'page-tree'
    JOIN `term` tp ON tp.`id` = t.`parent_id`
    JOIN `term_assignment` pa ON pa.`term_id` = tp.`id` AND pa.`entity_type` = `entry`.`type`
    WHERE ta.`entity_type` = `entry`.`type`
      AND ta.`entity_id` = CAST(`entry`.`id` AS TEXT)
      AND (
        SELECT COUNT(*)
        FROM `term_assignment` ta2
        JOIN `term` t2 ON t2.`id` = ta2.`term_id`
        WHERE ta2.`entity_type` = `entry`.`type`
          AND ta2.`entity_id` = CAST(`entry`.`id` AS TEXT)
          AND t2.`taxonomy_id` = tx.`id`
      ) = 1
      AND (
        SELECT COUNT(*)
        FROM `term_assignment` pa2
        WHERE pa2.`term_id` = tp.`id` AND pa2.`entity_type` = `entry`.`type`
      ) = 1
      AND CAST(pa.`entity_id` AS INTEGER) != `entry`.`id`
    LIMIT 1
  )
WHERE EXISTS (
  SELECT 1 FROM `taxonomy` tx WHERE tx.`slug` = 'page-tree'
);
