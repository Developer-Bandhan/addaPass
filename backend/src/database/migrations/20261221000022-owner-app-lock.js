// Owner app lock with fingerprint or Face ID (passkeys, WebAuthn). A passkey lives on the
// owner's phone; the server keeps only its public key. The lock is set per login (per phone):
// owner_sessions.lock_passkey_id is the passkey that unlocks this login, null when the lock is off.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      CREATE TABLE owner_passkeys (
        id UUID PRIMARY KEY,
        owner_id UUID NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
        credential_id VARCHAR(1024) NOT NULL UNIQUE,
        public_key TEXT NOT NULL,
        counter BIGINT NOT NULL DEFAULT 0,
        transports JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMPTZ NOT NULL,
        last_used_at TIMESTAMPTZ
      );
      CREATE INDEX owner_passkeys_owner_id ON owner_passkeys (owner_id);
      ALTER TABLE owner_sessions
        ADD COLUMN lock_passkey_id UUID REFERENCES owner_passkeys(id) ON DELETE SET NULL,
        ADD COLUMN unlocked_until TIMESTAMPTZ,
        ADD COLUMN lock_challenge VARCHAR(255);
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE owner_sessions
        DROP COLUMN lock_passkey_id, DROP COLUMN unlocked_until, DROP COLUMN lock_challenge;
      DROP TABLE owner_passkeys;
    `),
};
