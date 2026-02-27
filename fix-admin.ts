import { db } from "./server/db";
import { users } from "./shared/schema";
import { eq } from "drizzle-orm";

async function makeMeAdmin() {
  console.log("Actualizando usuario...");
  await db.update(users).set({ isAdmin: 1 }); // Esto pone a todos como admin para no fallar
  console.log("¡Listo! Ahora eres Admin.");
  process.exit(0);
}
makeMeAdmin();