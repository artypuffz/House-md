"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkPassword, setAdminSessionCookie, clearAdminSessionCookie, isAdminAuthed } from "@/lib/adminAuth";
import { runIngestion } from "@/lib/ingestion/pipeline";

export async function adminLogin(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) {
    redirect("/admin?error=1");
  }
  await setAdminSessionCookie();
  redirect("/admin");
}

export async function adminLogout() {
  await clearAdminSessionCookie();
  redirect("/admin");
}

export async function triggerIngestion() {
  const authed = await isAdminAuthed();
  if (!authed) {
    redirect("/admin");
  }
  await runIngestion("MANUAL");
  revalidatePath("/admin");
  revalidatePath("/");
}
