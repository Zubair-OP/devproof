import { loadEnv } from "../src/config/env.js";
import { createStorage } from "../src/lib/storage.js";

// Run once for each Supabase project: npm run setup-storage -w @devproof/api
await createStorage(loadEnv(process.env)).setUpBucket();
console.log("The image bucket is ready.");
