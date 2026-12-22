exports.up = async function (knex) {
  await knex.schema.alterTable('short_links', (table) => {
    table.string('management_hash', 64).nullable();
  });

  await knex.schema.createTable('short_link_daily_clicks', (table) => {
    table.string('slug', 64).notNullable()
      .references('slug').inTable('short_links')
      .onDelete('CASCADE');

    table.date('day').notNullable();
    table.bigInteger('clicks').notNullable().defaultTo(0);
    table.primary(['slug', 'day']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTable('short_link_daily_clicks');
  await knex.schema.alterTable('short_links', (table) => {
    table.dropColumn('management_hash');
  });
};