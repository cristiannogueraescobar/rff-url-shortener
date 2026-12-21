exports.up = async function (knex) {
  await knex.schema.createTable('short_links', (table) => {
    table.string('slug', 64).primary();
    table.text('destination_url').notNullable();
    table.timestamp('expires_at', { useTz: true }).nullable();
    table.timestamp('created_at', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTable('short_links');
};