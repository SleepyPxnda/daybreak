INSERT INTO `todo` (`kind`, `horizon`, `text`, `task_id`, `account_id`, `sort_order`, `done_at`, `comment`, `created_at`)
SELECT 'reminder', 'near', `task_step`.`text`, `task_step`.`task_id`, `task`.`account_id`, `task_step`.`sort_order`, `task_step`.`done_at`, `task_step`.`comment`, `task_step`.`created_at`
FROM `task_step`
INNER JOIN `task` ON `task`.`id` = `task_step`.`task_id`
ORDER BY `task_step`.`task_id`, `task_step`.`sort_order`, `task_step`.`id`;
