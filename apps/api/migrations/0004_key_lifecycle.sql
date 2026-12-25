ALTER TABLE api_keys ADD COLUMN last_used_at INTEGER;
UPDATE api_keys SET scopes = 'tools:execute usage:read executions:read' WHERE scopes = 'tools:execute';
ALTER TABLE feedback ADD COLUMN reviewed_at INTEGER;
