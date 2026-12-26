import { Client } from "pg";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  ENVIRONMENT: string;
  DEMO_RESTAURANT_ID: string;
}

export async function connectDb(env: Env): Promise<Client> {
  const client = new Client({
    connectionString: env.HYPERDRIVE.connectionString,
  });
  await client.connect();
  return client;
}

export async function withTenantDb<T>(
  env: Env,
  restaurantId: string,
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const client = await connectDb(env);
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT set_config('app.restaurant_id', $1, true)",
      [restaurantId]
    );
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}
