SELECT name, setting, unit, context, source, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers', 'work_mem', 'max_connections',
               'hash_mem_multiplier', 'reserved_connections',
               'superuser_reserved_connections')
ORDER BY name;
