import { supabase } from "./supabase.ts";

const { error } = await supabase.auth.getSession();
if (error) throw error;

console.log(
  "Supabase client initialized. Import it from src/supabase.ts to query your project.",
);
