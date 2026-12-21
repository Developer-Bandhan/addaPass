// Who an offer was meant for, saved when the owner sends it, so the customer can see it again
// in the app after removing the phone notification. Also customers with notifications off.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      CREATE TABLE notification_recipients (
        notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
        customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
        PRIMARY KEY (notification_id, customer_id)
      );
      CREATE INDEX notification_recipients_customer_id ON notification_recipients (customer_id);
    `),

  down: (queryInterface) => queryInterface.sequelize.query('DROP TABLE notification_recipients'),
};
