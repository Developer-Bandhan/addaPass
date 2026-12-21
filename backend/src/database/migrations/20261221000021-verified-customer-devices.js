// A customer session made after a correct OTP. Before 2026-12-21 a new number could join
// without OTP, so anyone could take a number that was not theirs. Those old sessions stay
// false: the first OTP login or join of that number ends them (customer-device.service.ts).
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(
      'ALTER TABLE customer_devices ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT false',
    ),

  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE customer_devices DROP COLUMN is_verified'),
};
