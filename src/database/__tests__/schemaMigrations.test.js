import schema from '../schema';
import migrations from '../migrations';

/**
 * A phone that migrated from an older version must end up with the same
 * columns as a fresh install of the current schema. WatermelonDB applies the
 * migration steps to existing databases and the schema to new ones, so the two
 * must agree on every column a migration adds.
 */
const addedColumns = () =>
  migrations.sortedMigrations.flatMap(({ toVersion, steps }) =>
    steps
      .filter((step) => step.type === 'add_columns')
      .flatMap((step) => step.columns.map((column) => ({ toVersion, table: step.table, column })))
  );

describe('schema and migrations', () => {
  it('end at the same version', () => {
    expect(migrations.maxVersion).toBe(schema.version);
  });

  it('cover every version after the first without gaps', () => {
    const versions = migrations.sortedMigrations.map(({ toVersion }) => toVersion);
    const expected = Array.from({ length: schema.version - 1 }, (_, index) => index + 2);
    expect(versions).toEqual(expected);
  });

  it('declare every migrated column in the schema with the same type', () => {
    const columns = addedColumns();
    expect(columns.length).toBeGreaterThan(0);

    columns.forEach(({ toVersion, table, column }) => {
      const tableSchema = schema.tables[table];
      expect({ toVersion, table, exists: Boolean(tableSchema) }).toEqual({
        toVersion,
        table,
        exists: true,
      });

      const declared = tableSchema.columns[column.name];
      expect({ table, column: column.name, declared: Boolean(declared) }).toEqual({
        table,
        column: column.name,
        declared: true,
      });
      expect({
        table,
        column: column.name,
        type: declared.type,
        isOptional: Boolean(declared.isOptional),
        isIndexed: Boolean(declared.isIndexed),
      }).toEqual({
        table,
        column: column.name,
        type: column.type,
        isOptional: Boolean(column.isOptional),
        isIndexed: Boolean(column.isIndexed),
      });
    });
  });

  it('only create tables that the schema declares', () => {
    migrations.sortedMigrations.forEach(({ steps }) => {
      steps
        .filter((step) => step.type === 'create_table')
        .forEach((step) => expect(Object.keys(schema.tables)).toContain(step.schema.name));
    });
  });
});
