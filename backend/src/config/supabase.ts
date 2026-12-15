import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env do backend.');
}

// Chave service_role: usada só no servidor, nunca no app. O acesso é validado pelo backend (vínculo + JWT).
export const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
