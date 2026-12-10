-- Remove the two development administrator accounts identified during the
-- production login audit. This intentionally leaves all other users untouched.
DELETE FROM users
WHERE lower(email) IN ('admin@example.com', 'admin@example.org');
