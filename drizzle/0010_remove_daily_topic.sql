UPDATE `todo` SET `sort_order` = `ranked`.`new_sort_order`
FROM (
  SELECT `id`, (
    SELECT COALESCE(MAX(r.sort_order), -1) FROM `todo` r WHERE r.kind = 'reminder' AND r.done_at IS NULL
  ) + ROW_NUMBER() OVER (ORDER BY `sort_order`, `id`) AS `new_sort_order`
  FROM `todo`
  WHERE `kind` = 'daily_topic' AND `done_at` IS NULL
) AS `ranked`
WHERE `todo`.`id` = `ranked`.`id`;
--> statement-breakpoint
UPDATE `todo` SET `kind` = 'reminder' WHERE `kind` = 'daily_topic';
