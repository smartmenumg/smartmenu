import { createAdminClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/actions";
import { getEffectiveTheatreId } from "@/lib/theatre-context";
import { redirect } from "next/navigation";
import { BillPrintClient } from "./bill-print-client";

export default async function BillPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const session = await getCurrentProfile();
  if (!session || !["admin", "super_admin"].includes(session.profile.role)) {
    redirect("/auth/login");
  }

  const effectiveTheatreId = await getEffectiveTheatreId();
  const admin = await createAdminClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let orderQuery = (admin as any)
    .from("orders")
    .select("*, auditoriums(name), order_items(*), payments(*)")
    .eq("id", orderId);

  if (effectiveTheatreId !== null) {
    orderQuery = orderQuery.eq("theatre_id", effectiveTheatreId);
  }

  const { data: order } = await orderQuery.single();

  if (!order) redirect("/dashboard/admin");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: theatre } = await (admin as any)
    .from("theatres")
    .select("name, address")
    .eq("id", order.theatre_id)
    .single();

  return <BillPrintClient order={order} theatre={theatre} />;
}
