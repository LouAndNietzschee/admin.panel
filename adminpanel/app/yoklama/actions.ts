"use server";

import { createClient } from "@/lib/supabase/server";

// Üyeyi derse geldi / gelmedi olarak işaretle
export async function setAttendance(classId: string, memberId: string, present: boolean) {
  const supabase = await createClient();
  const { error } = present
    ? await supabase
        .from("attendance")
        .upsert({ class_id: classId, member_id: memberId }, { onConflict: "class_id,member_id", ignoreDuplicates: true })
    : await supabase.from("attendance").delete().eq("class_id", classId).eq("member_id", memberId);

  return error ? { error: error.message } : { ok: true };
}
