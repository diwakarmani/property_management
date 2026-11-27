/**
 * Validates request and response samples against the vendored OpenAPI spec (ADR-0011), so a mock
 * cannot drift from what the backend really sends. Stricter than the spec on one point: objects
 * reject properties the spec does not list. Looser on another: any property may be null, because
 * springdoc does not mark nullability and Java fields are nullable unless marked required.
 */
import Ajv, { type ValidateFunction } from 'ajv';

type Json = Record<string, any>;

const spec: Json = require('../../../contracts/openapi.json');

const strict = (schema: Json): Json => {
  if (!schema || typeof schema !== 'object') return schema;
  if (Array.isArray(schema)) return schema.map(strict);
  const out: Json = {};
  for (const [key, value] of Object.entries(schema)) {
    out[key] = key === 'properties' ? value : strict(value);
  }
  if (schema.properties) {
    out.properties = Object.fromEntries(
      Object.entries(schema.properties as Json).map(([name, prop]) => {
        const inner = strict(prop as Json);
        const nullable = inner.$ref
          ? { anyOf: [inner, { type: 'null' }] }
          : { ...inner, nullable: true };
        return [name, nullable];
      }),
    );
    if (out.additionalProperties === undefined) out.additionalProperties = false;
  }
  return out;
};

const ajv = new Ajv({ strict: false, validateFormats: false, allErrors: true });
ajv.addSchema({ $id: 'spec', components: { schemas: strict(spec.components.schemas) } });

export type SchemaName = keyof typeof spec.components.schemas & string;

export const schemaNames = (): string[] => Object.keys(spec.components.schemas);

/** Returns the problems found, or an empty list when the sample matches the schema. */
export const sampleErrors = (schemaName: string, sample: unknown): string[] => {
  const validate: ValidateFunction | undefined = ajv.getSchema(
    `spec#/components/schemas/${schemaName}`,
  );
  if (!validate) return [`No schema named ${schemaName} in contracts/openapi.json`];
  if (validate(sample)) return [];
  return (validate.errors ?? []).map(
    (e) =>
      `${e.instancePath || '(root)'} ${e.message}${e.params && 'additionalProperty' in e.params ? `: ${e.params.additionalProperty}` : ''}`,
  );
};
