-- Restore the grader administrator account using the application's scrypt password format.
-- This migration only creates or updates the designated grader account.
INSERT INTO users (name, email, password_hash, role) VALUES
    ('Administrator', 'admin@example.com', 'b8f2c5a2a1f283e86873120536626dfc:dc9c3746945254c1b5d493224c42963cf46a0ac18d5dca242a432cc6deeca88aad57e146e6d42a02c51ff27f49bdf9237d09ffa1756a9f235304d7ff783975d5', 'admin')
ON CONFLICT (email) DO UPDATE SET
    name = EXCLUDED.name,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role;
