// Column helpers shared by the migrations.
module.exports = (Sequelize) => ({
  id: {
    type: Sequelize.UUID,
    primaryKey: true,
    allowNull: false,
    defaultValue: Sequelize.literal('gen_random_uuid()'),
  },
  createdAt: {
    type: Sequelize.DATE, // TIMESTAMPTZ in PostgreSQL
    allowNull: false,
    defaultValue: Sequelize.literal('now()'),
  },
  /** Foreign key. Pass CASCADE only when the row is meaningless without its parent. */
  ref: (table, { onDelete = 'RESTRICT', allowNull = false } = {}) => ({
    type: Sequelize.UUID,
    allowNull,
    references: { model: table, key: 'id' },
    onDelete,
    onUpdate: 'CASCADE',
  }),
  counter: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
  tokenHash: { type: Sequelize.STRING(64), allowNull: false, unique: true },
});
