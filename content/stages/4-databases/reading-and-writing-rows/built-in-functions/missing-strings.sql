SELECT 'Ada' || ' ' || CAST(NULL AS text) AS strict_label,
       concat_ws(' ', 'Ada', CAST(NULL AS text), 'Lovelace') AS skipped,
       concat_ws(' ', 'Ada', '', 'Lovelace') AS empty_kept,
       substring('database' FROM 1 FOR 4) AS prefix;
