INSERT INTO `entry` (`id`, `text`, `task_id`, `created_at`)
SELECT `id`, `text`, `task_id`, `created_at` FROM `task_log_entry`;
